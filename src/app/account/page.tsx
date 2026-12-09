import Link from "next/link";

import { redirect } from "next/navigation";

import {
  ArrowLeft,
  ShieldCheck,
  Smartphone,
  UserRound
} from "lucide-react";

import { getCurrentProfile } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { duoRequired } from "@/lib/duo-pilot-session";
import { hasDuoApproval } from "@/lib/duo-pilot";


import {
  ChangePasswordForm
} from "@/components/change-password-form";

export const dynamic = "force-dynamic";

export default async function AccountPage() {

  const profile = await getCurrentProfile(true);

  if (
    !profile ||
    profile.status !== "active" ||
    !["admin", "staff", "accountable_officer"].includes(profile.role)
  ) {
    redirect("/login");
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (
    userError ||
    !user ||
    user.id !== profile.id
  ) {
    redirect("/login");
  }

  const mustChangePassword =
    user.app_metadata?.gso_must_change_password === true;

  const duoEnabled =
    duoRequired(user.email, user.app_metadata);

  const duoVerified =
    duoEnabled
      ? await hasDuoApproval()
      : false;

  const dashboard =
    profile.role === "accountable_officer"
      ? "/officer"
      : "/dashboard";

  return (

    <main className="mx-auto min-h-dvh max-w-3xl space-y-6 px-4 py-6">

      <div className="flex flex-wrap items-center justify-between gap-3">

        {!mustChangePassword && (<Link
          href={dashboard}
          className="inline-flex items-center gap-2 text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>)}

        <form action="/auth/duo/verify" method="post">
    <input
      type="hidden"
      name="action"
      value="cancel"
    />
          <button
            type="submit"
            className="rounded-md border px-3 py-2 text-sm"
          >
            Sign Out
          </button>
        </form>

      </div>

      <div>

        <h1 className="text-2xl font-bold">
          {mustChangePassword
            ? "Secure Your Account"
            : "Account Settings"}
        </h1>

        <p className="text-sm text-muted-foreground">
          Manage your personal account and security.
        </p>

      </div>

      <section className="space-y-4 rounded-xl border bg-card p-5">

        <div className="flex items-center gap-3">

          <UserRound className="h-6 w-6" />

          <h2 className="font-semibold">
            My Profile
          </h2>

        </div>

        <div className="grid gap-3 sm:grid-cols-2">

          <div>

            <p className="text-xs text-muted-foreground">
              Full Name
            </p>

            <p className="font-medium">
              {profile.full_name}
            </p>

          </div>

          <div>

            <p className="text-xs text-muted-foreground">
              Email Address
            </p>

            <p className="break-all font-medium">
              {profile.email}
            </p>

          </div>

          <div>

            <p className="text-xs text-muted-foreground">
              Account Role
            </p>

            <p className="font-medium capitalize">
              {profile.role.replaceAll("_", " ")}
            </p>

          </div>

          <div>

            <p className="text-xs text-muted-foreground">
              Account Status
            </p>

            <p className="font-medium text-emerald-600">
              Active
            </p>

          </div>

        </div>

      </section>

      {mustChangePassword && (

        <div
          role="alert"
          className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4"
        >

          <p className="font-semibold text-amber-700 dark:text-amber-300">
            Password Change Required
          </p>

          <p className="text-sm text-muted-foreground">

            You are using a temporary password.
            Create your own password before
            accessing your dashboard.

          </p>

          <p className="text-sm text-muted-foreground">

            After changing your password,
            sign in again using your new credentials.

          </p>

        </div>

      )}

      <ChangePasswordForm />

      <section className="space-y-4 rounded-xl border bg-card p-5">

        <div className="flex items-center gap-3">

          <ShieldCheck className="h-6 w-6" />

          <div className="flex-1">

            <h2 className="font-semibold">
              Two-Factor Authentication
            </h2>

            <p className="text-sm text-muted-foreground">
              Push Notification Verification
            </p>

          </div>

          <span
            className={
              "rounded-full px-3 py-1 text-xs font-medium " +
              (duoVerified
                ? "bg-emerald-100 text-emerald-700"
                : "bg-muted text-muted-foreground")
            }
          >

            {duoVerified
              ? "Session Verified"
              : duoEnabled
                ? "Verification Required"
                : "Not Enabled"}

          </span>

        </div>

        <div className="rounded-lg border border-dashed p-4">

          <Smartphone className="mb-2 h-6 w-6" />

          <p className="font-medium">
            Trusted Device
          </p>

          <p className="text-sm text-muted-foreground">
            {duoVerified
              ? "Your current session has passed Duo Push verification."
              : duoEnabled
                ? "Your account requires Duo verification before accessing the system."
                : "Duo Push is not yet enabled for this account. Contact the administrator."}
          </p>

        </div>

      </section>

      <section className="space-y-4 rounded-xl border bg-card p-5">

        <h2 className="font-semibold">
          Account Security Status
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">

          <span className="text-sm text-muted-foreground">
            Password Setup
          </span>

          <span className="text-sm font-medium">

            {mustChangePassword
              ? "Change Required"
              : "No Change Required"}

          </span>

        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">

          <span className="text-sm text-muted-foreground">
            Authentication Method
          </span>

          <span className="text-sm font-medium">

            {duoEnabled
              ? "Password + Duo Push"
              : "Email and Password"}

          </span>

        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">

          <span className="text-sm text-muted-foreground">
            Duo Session
          </span>

          <span className={
            "text-sm font-medium " +
            (duoVerified
              ? "text-emerald-600"
              : "text-muted-foreground")
          }>

            {duoVerified
              ? "Verified"
              : "Not Verified"}

          </span>

        </div>

        <p className="text-xs text-muted-foreground">

          Trusted devices are managed by the
          administrator through Cisco Duo.
          Current session verification is shown
          here, not a complete device inventory.

        </p>

      </section>

      <p className="text-center text-xs text-muted-foreground">
        GSO-PMS - Municipality of Villanueva
      </p>

    
      {profile.role === "admin" && !mustChangePassword && (
        <section className="space-y-3 rounded-xl border bg-card p-5">

          <h2 className="font-semibold">
            Manage 2FA Enrollment
          </h2>

          <p className="text-sm text-muted-foreground">
            Manage employee trusted-device enrollment.
          </p>

          <Link
            href="/dashboard/duo-enrollment"
            className="inline-flex rounded-md border px-4 py-2 text-sm hover:bg-muted"
          >
            Open 2FA Enrollment
          </Link>

        </section>
      )}

    </main>

  );

}
