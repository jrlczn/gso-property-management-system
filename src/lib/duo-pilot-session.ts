import "server-only";

import {
  createHmac,
  timingSafeEqual
} from "node:crypto";

export const APPROVAL_COOKIE =
  "__Host-gso-duo-approved";

export const PENDING_COOKIE =
  "__Host-gso-duo-pending";

export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax" as const,
  path: "/"
};


export function duoRequired(
  email?: string | null,
  metadata?: Record<string, unknown> | null
) {

  if (metadata?.gso_duo_required === true) {
    return true;
  }

  const addresses = [
    process.env.GSO_DUO_PILOT_EMAIL,
    process.env.GSO_DUO_ADMIN_EMAIL
  ].filter(Boolean).map(value =>
    value!.trim().toLowerCase()
  );

  return Boolean(
    email && addresses.includes(
      email.trim().toLowerCase()
    )
  );
}

export function sessionId(claims: unknown) {

  const value = (
    claims as { session_id?: unknown } | null
  )?.session_id;

  return typeof value === "string" && value
    ? value
    : null;

}

type Ticket = {
  kind: "pending" | "approved";
  userId: string;
  sid: string;
  exp: number;
  state?: string;
  startedAt?: number;
};

function signature(value: string) {

  const secret =
    process.env.GSO_DUO_PILOT_SECRET;

  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
    throw Error("Duo signing secret not configured.");
  }

  return createHmac("sha256", secret)
    .update(value)
    .digest("base64url");

}

export function signTicket(ticket: Ticket) {

  const value = Buffer
    .from(JSON.stringify(ticket))
    .toString("base64url");

  return value + "." + signature(value);

}

export function readTicket(
  token: string | undefined
): Ticket | null {

  try {

    if (!token) return null;

    const parts = token.split(".");

    if (parts.length !== 2) return null;

    const [value, supplied] = parts;

    const expected = signature(value);

    const a = Buffer.from(supplied);
    const b = Buffer.from(expected);

    if (
      a.length !== b.length ||
      !timingSafeEqual(a, b)
    ) {
      return null;
    }

    const ticket = JSON.parse(
      Buffer.from(value, "base64url").toString()
    ) as Ticket;

    if (
      !Number.isFinite(ticket.exp) ||
      ticket.exp <= Date.now()
    ) {
      return null;
    }

    return ticket;

  } catch {

    return null;

  }

}

export function duoApproved(
  token: string | undefined,
  userId: string,
  sid: string | null
) {

  const ticket = readTicket(token);

  return Boolean(
    sid &&
    ticket &&
    ticket.kind === "approved" &&
    ticket.userId === userId &&
    ticket.sid === sid
  );

}
