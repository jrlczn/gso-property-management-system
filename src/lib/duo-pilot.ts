import "server-only";

import { cookies } from "next/headers";

import { Client } from
  "@duosecurity/duo_universal";

import { createClient } from
  "@/lib/supabase/server";

import {
  APPROVAL_COOKIE,
  PENDING_COOKIE,
  COOKIE_OPTIONS,
  duoRequired,
  duoApproved,
  sessionId,
  signTicket,
  readTicket
} from "./duo-pilot-session";

export function configuredOrigin() {

  const url = new URL(
    process.env.DUO_REDIRECT_URI!
  );

  if (url.protocol !== "https:") {
    throw Error("HTTPS is required.");
  }

  return url.origin;

}

function duoClient() {

  return new Client({
    clientId: process.env.DUO_CLIENT_ID!,
    clientSecret: process.env.DUO_CLIENT_SECRET!,
    apiHost: process.env.DUO_API_HOSTNAME!,
    redirectUrl: process.env.DUO_REDIRECT_URI!
  });

}

async function identity() {

  const supabase = await createClient();

  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (
    error ||
    !user?.email ||
    !duoRequired(user.email, user.app_metadata)
  ) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("status, role")
    .eq("id", user.id)
    .single();

  if (
    !profile ||
    profile.status !== "active" ||
    !["admin", "staff", "accountable_officer"]
      .includes(profile.role)
  ) {
    return null;
  }

  const claims = await supabase.auth.getClaims();

  const sid = sessionId(claims.data?.claims);

  if (claims.error || !sid) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email,
    sid
  };

}

export async function clearDuoSession() {

  const store = await cookies();

  for (const name of [
    APPROVAL_COOKIE,
    PENDING_COOKIE
  ]) {

    store.set(name, "", {
      ...COOKIE_OPTIONS,
      maxAge: 0
    });

  }

}

export async function beginDuo() {

  const current = await identity();

  if (!current) {
    console.error("[GSO-DUO] LOGIN SESSION INVALID");
    throw Error("No eligible login session.");
  }

  configuredOrigin();

  const client = duoClient();

  console.info("[GSO-DUO] HEALTH CHECK STARTED");
    await client.healthCheck();
    console.info("[GSO-DUO] HEALTH CHECK PASSED");

  const state = client.generateState();

  const url = await client.createAuthUrl(
    current.email,
    state
  );

  console.info("[GSO-DUO] AUTH URL CREATED");
    console.info("[GSO-DUO] SIGNING PENDING SESSION");
    const now = Date.now();

  const store = await cookies();

  store.set(
    PENDING_COOKIE,
    signTicket({
      kind: "pending",
      userId: current.userId,
      sid: current.sid,
      state,
      startedAt: now,
      exp: now + 300000
    }),
    {
      ...COOKIE_OPTIONS,
      maxAge: 300
    }
  );

  console.info("[GSO-DUO] PENDING SESSION CREATED");
    return url;

}

export async function completeDuo(
  state: string | null,
  code: string | null
) {

  const store = await cookies();

  const pending = readTicket(
    store.get(PENDING_COOKIE)?.value
  );

  const current = await identity();

  if (
    !current ||
    !pending ||
    pending.kind !== "pending" ||
    pending.userId !== current.userId ||
    pending.sid !== current.sid ||
    !state ||
    !code ||
    pending.state !== state ||
    typeof pending.startedAt !== "number"
  ) {
    console.error("[GSO-DUO] CALLBACK SESSION INVALID");
    throw Error("Invalid or expired request.");
  }

  store.set(PENDING_COOKIE, "", {
    ...COOKIE_OPTIONS,
    maxAge: 0
  });

  console.info("[GSO-DUO] VERIFYING DUO RESPONSE");
    const result =
    await duoClient()
      .exchangeAuthorizationCodeFor2FAResult(
        code,
        current.email
      );


  console.info("[GSO-DUO] DUO RESPONSE RECEIVED");

  const verified = result as unknown as {
    auth_result?: { result?: unknown };
    auth_context?: {
      factor?: unknown;
      result?: unknown;
      reason?: unknown;
    };
    auth_time?: unknown;
    amr?: unknown;
  };

  const factor = verified.auth_context?.factor;
  const authTime = verified.auth_time;
  const amr = verified.amr;

  const checks = {
    authResultAllowed:
      verified.auth_result?.result === "allow",

    mfaPresent:
      Array.isArray(amr) && amr.includes("mfa"),

    authTimeIsValid:
      typeof authTime === "number" &&
      Number.isFinite(authTime),

    authTimeAfterStart:
      typeof authTime === "number" &&
      Number.isFinite(authTime) &&
      authTime * 1000 >= pending.startedAt - 5000,

    authTimeNotInFuture:
      typeof authTime === "number" &&
      Number.isFinite(authTime) &&
      authTime * 1000 <= Date.now() + 5000,

    factorIsDuoPush:
      typeof factor === "string" &&
      ["duo_push", "verified_duo_push"].includes(factor)
  };

  console.info("[GSO-DUO] CLAIM VALIDATION", {
    topLevelKeys: Object.keys(
      result as unknown as Record<string, unknown>
    ),
    authResult:
      typeof verified.auth_result?.result === "string"
        ? verified.auth_result.result : null,
    factor:
      typeof factor === "string" ? factor : null,
    contextResult:
      typeof verified.auth_context?.result === "string"
        ? verified.auth_context.result : null,
    contextReason:
      typeof verified.auth_context?.reason === "string"
        ? verified.auth_context.reason : null,
    amr: Array.isArray(amr)
      ? amr.filter(value => typeof value === "string")
      : null,
    authTimeType: typeof authTime,
    secondsSinceAuth:
      typeof authTime === "number" &&
      Number.isFinite(authTime)
        ? Math.round(Date.now() / 1000 - authTime)
        : null,
    secondsFromStart:
      typeof authTime === "number" &&
      Number.isFinite(authTime)
        ? Math.round(authTime - pending.startedAt / 1000)
        : null,
    checks
  });

  if (Object.values(checks).some(passed => !passed)) {
    console.error("[GSO-DUO] FRESH PUSH VALIDATION FAILED");
    throw Error("Fresh Duo Push approval required.");
  }

  const duration = 8 * 60 * 60;

  store.set(
    APPROVAL_COOKIE,
    signTicket({
      kind: "approved",
      userId: current.userId,
      sid: current.sid,
      exp: Date.now() + duration * 1000
    }),
    {
      ...COOKIE_OPTIONS,
      maxAge: duration
    }
  );

}

export async function hasDuoApproval() {

  const current = await identity();

  if (!current) return false;

  const store = await cookies();

  return duoApproved(
    store.get(APPROVAL_COOKIE)?.value,
    current.userId,
    current.sid
  );

}
