
import "server-only";
import { createHash, createHmac } from "node:crypto";

type DuoUser = {
  user_id: string;
  username: string;
  email: string;
  status: string;
  notes?: string;
  is_enrolled?: boolean;
  phones?: { activated?: boolean; capabilities?: string[] }[];
  groups?: { group_id: string }[];
};

export function duoAdminConfigured() {
  return [
    "DUO_ADMIN_IKEY",
    "DUO_ADMIN_SKEY",
    "DUO_ADMIN_HOST",
    "DUO_ADMIN_GROUP_ID"
  ].every(key => Boolean(process.env[key]?.trim()));
}

function hash(value: string) {
  return createHash("sha512")
    .update(value)
    .digest("hex");
}

function encode(value: string) {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, c =>
      "%" + c.charCodeAt(0).toString(16).toUpperCase()
    );
}

async function duoRequest<T>(
  method: "GET" | "POST",
  endpoint: string,
  params: Record<string, string | number> = {}
): Promise<T> {

  const ikey = process.env.DUO_ADMIN_IKEY?.trim();
  const skey = process.env.DUO_ADMIN_SKEY?.trim();
  const host = process.env.DUO_ADMIN_HOST
    ?.trim().toLowerCase();

  if (
    !ikey || !skey || !host ||
    !/^api-[a-z0-9]+\.duosecurity\.com$/.test(host)
  ) {
    throw Error("Invalid Admin API configuration.");
  }

  const date = new Date().toUTCString()
    .replace("GMT", "-0000");

  const query = method === "GET"
    ? Object.keys(params).sort().map(key =>
        encode(key) + "=" + encode(String(params[key]))
      ).join("&")
    : "";

  const body = method === "POST"
    ? JSON.stringify(params)
    : "";

  const canonical = [
    date, method, host, endpoint, query,
    hash(body), hash("")
  ].join("\n");

  const signature = createHmac("sha512", skey)
    .update(canonical)
    .digest("hex");

  const authorization = "Basic " +
    Buffer.from(ikey + ":" + signature).toString("base64");

  const response = await fetch(
    "https://" + host + endpoint +
      (query ? "?" + query : ""),
    {
      method,
      headers: {
        Date: date,
        Authorization: authorization,
        "Content-Type": "application/json"
      },
      body: method === "POST" ? body : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000)
    }
  );

  const result = await response.json() as {
    stat: string;
    response: T;
    code?: number;
  };

  if (!response.ok || result.stat !== "OK") {
    console.error("[DUO ADMIN]", {
      status: response.status,
      code: result.code
    });

    throw Error("Duo Admin API request failed.");
  }

  return result.response;
}

export async function provisionDuoUser(
  userId: string,
  email: string,
  fullName: string
) {

  const groupId = process.env.DUO_ADMIN_GROUP_ID?.trim();

  if (!groupId || !/^DG[A-Z0-9]{18}$/.test(groupId)) {
    throw Error("Invalid Duo Group ID.");
  }

  const marker = "GSO-PMS profile " + userId;

  const found = await duoRequest<DuoUser[]>(
    "GET", "/admin/v1/users", { username: email }
  );

  const matches = await duoRequest<DuoUser[]>(
    "GET", "/admin/v1/users", { email }
  );

  let user = found[0];

  if (matches.some(match => match.user_id !== user?.user_id)) {
    throw Error("Duo email is already associated with another identity.");
  }

  if (!user) {
    user = await duoRequest<DuoUser>(
      "POST", "/admin/v1/users",
      {
        username: email,
        email,
        realname: fullName,
        status: "active",
        notes: marker
      }
    );
  }

  if (
    user.username.toLowerCase() !== email ||
    user.email?.toLowerCase() !== email ||
    user.status !== "active" ||
    user.notes !== marker ||
    !/^DU[A-Z0-9]{18}$/.test(user.user_id)
  ) {
    console.log("[DUO IDENTITY CHECK]", {
    usernameMatches:
      user.username?.toLowerCase() === email,

    emailMatches:
      user.email?.toLowerCase() === email,

    accountActive:
      user.status === "active",

    ownershipMatches:
      user.notes === marker,

    ownershipMarkerExists:
      Boolean(user.notes?.trim()),

    userIdValid:
      /^DU[A-Z0-9]{18}$/.test(user.user_id),

    registeredPhones:
      user.phones?.length ?? 0,

    alreadyEnrolled:
      user.is_enrolled === true
  });

  throw Error("Existing Duo identity requires manual administrator review.");
  }

  if (!user.groups?.some(g => g.group_id === groupId)) {
    await duoRequest(
      "POST",
      "/admin/v1/users/" + user.user_id + "/groups",
      { group_id: groupId }
    );
  }

  if (
    user.phones?.some(phone =>
      phone.activated === true &&
      phone.capabilities?.includes("push")
    )
  ) {
    return {
      duoUserId: user.user_id,
      emailSent: false
    };
  }

  if (user.is_enrolled || user.phones?.length) {
    throw Error("Existing authentication device requires administrator review.");
  }

  await duoRequest(
    "POST",
    "/admin/v1/users/enroll",
    { username: email, email, valid_secs: 86400 }
  );

  return {
    duoUserId: user.user_id,
    emailSent: true
  };
}


export type DuoReview = {
  kind:
    | "new"
    | "pending"
    | "review"
    | "ready"
    | "linked"
    | "unavailable";

  label: string;
  phones: number;
  pushReady: boolean;
  groupMember: boolean;
  marker?: string;
};

export async function reviewDuoAccount(
  profileId: string,
  email: string,
  linkedId?: string,
  required = false
): Promise<DuoReview> {

  const unavailable: DuoReview = {
    kind: "unavailable",
    label: "Duo Status Unavailable",
    phones: 0,
    pushReady: false,
    groupMember: false
  };

  try {

    if (!duoAdminConfigured()) {
      return unavailable;
    }

    email = email.trim().toLowerCase();

    const accounts = await duoRequest<DuoUser[]>(
      "GET",
      "/admin/v1/users",
      { username: email }
    );

    if (!Array.isArray(accounts)) {
      return unavailable;
    }

    if (accounts.length === 0) {

      if (linkedId || required) {
        return {
          ...unavailable,
          kind: "review",
          label: "Existing Account Review Required"
        };
      }

      return {
        ...unavailable,
        kind: "new",
        label: "No Matching Duo Username"
      };

    }

    if (accounts.length !== 1) {
      return unavailable;
    }

    const user = accounts[0];

    const phones = user.phones?.length ?? 0;

    const pushReady = Boolean(
      user.phones?.some(phone =>
        phone.activated === true &&
        phone.capabilities?.includes("push")
      )
    );

    const groupMember = Boolean(
      user.groups?.some(group =>
        group.group_id ===
          process.env.DUO_ADMIN_GROUP_ID?.trim()
      )
    );

    const base = {
      phones,
      pushReady,
      groupMember
    };

    const marker = "GSO-PMS profile " + profileId;

    const identityMatches =
      user.username?.toLowerCase() === email &&
      user.email?.toLowerCase() === email &&
      user.status === "active" &&
      /^DU[A-Z0-9]{18}$/.test(user.user_id) &&
      (!linkedId || linkedId === user.user_id);

    if (!identityMatches) {

      return {
        ...base,
        kind: "review",
        label: "Identity Review Required"
      };

    }

    if (user.notes !== marker) {

      return {
        ...base,
        kind: "review",
        label: pushReady
          ? "Registered - Not Linked"
          : "Existing Account Review Required",

        marker:
          !user.notes?.trim() && !linkedId
            ? marker
            : undefined
      };

    }

    if (pushReady) {

      if (!groupMember) {
        return {
          ...base,
          kind: "review",
          label: "Group Membership Review Required"
        };
      }

      return {
        ...base,
        kind: linkedId && required
          ? "linked"
          : "ready",

        label: linkedId && required
          ? "Linked - Push Ready"
          : "Reviewed - Ready to Link"
      };

    }

    if (phones > 0 || user.is_enrolled) {

      return {
        ...base,
        kind: "review",
        label: "Authentication Device Review Required"
      };

    }

    return {
      ...base,
      kind: "pending",
      label: "Enrollment Pending"
    };

  } catch {

    console.error(
      "[DUO REVIEW] Unable to retrieve enrollment status."
    );

    return unavailable;

  }

}
