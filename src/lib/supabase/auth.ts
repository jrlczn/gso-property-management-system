import "server-only";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { APPROVAL_COOKIE, duoRequired, duoApproved, sessionId } from "@/lib/duo-pilot-session";
import { createClient } from "./server";

export async function getCurrentProfile(
    allowPasswordChange = false
  ) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  if (duoRequired(user.email, user.app_metadata)) {

    const claims = await supabase.auth.getClaims();

    const sid = sessionId(
      claims.data?.claims
    );

    const store = await cookies();

    if (
      claims.error ||
      !duoApproved(
        store.get(APPROVAL_COOKIE)?.value,
        user.id,
        sid
      )
    ) {
      redirect("/auth/duo/verify");
    }

  }

  if (
    user.app_metadata?.gso_must_change_password === true &&
    !allowPasswordChange
  ) {
    redirect("/account");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return profile;
}

/** Redirects to /login if there's no active session. */
export async function requireUser() {
  const profile = await getCurrentProfile();
  if (!profile || profile.status !== "active") {
    redirect("/login");
  }

  if (profile.role === "accountable_officer") {
    redirect("/officer");
  }

  if (!["admin", "staff"].includes(profile.role)) {
    redirect("/login");
  }

  return profile;
}

/** Redirects non-admins back to the dashboard. Always re-check role in
 * server actions too - proxy.ts route matching alone is not sufficient. */
export async function requireAdmin() {
  const profile = await requireUser();
  if (profile.role !== "admin") {
    redirect("/dashboard");
  }
  return profile;
}


export async function requireOfficer() {

  const profile = await getCurrentProfile();

  if (!profile || profile.status !== "active") {
    redirect("/login");
  }

  if (profile.role !== "accountable_officer") {
    redirect("/dashboard");
  }

  return profile;

}
