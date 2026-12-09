
import Link from "next/link";
import { ShieldCheck, Smartphone } from "lucide-react";

import { requireAdmin } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasDuoApproval } from "@/lib/duo-pilot";
import { duoRequired } from "@/lib/duo-pilot-session";
import { duoAdminConfigured, reviewDuoAccount } from "@/lib/duo-admin";
import { enrollUser } from "./actions";

export const dynamic = "force-dynamic";

const PAGE = "/dashboard/duo-enrollment";

export default async function DuoEnrollmentPage({
  searchParams
}: {
  searchParams: Promise<{
    q?: string;
    role?: string;
    sort?: string;
    page?: string;
    result?: string;
  }>;
}) {

  const administrator = await requireAdmin();
  const verified = await hasDuoApproval();
  const configured = duoAdminConfigured();
  const params = await searchParams;

  const q = typeof params.q === "string"
    ? params.q.trim().slice(0, 100) : "";

  const role = params.role ?? "all";
  const sort = params.sort === "desc" ? "desc" : "asc";
  const requestedPage = Number(params.page ?? 1);
  const page = Number.isSafeInteger(requestedPage)
    ? Math.max(1, Math.min(10000, requestedPage)) : 1;

  const size = 10;

  const supabase = await createClient();

  let query = supabase
    .from("profiles")
    .select("id, full_name, email, role, status", {
      count: "exact"
    })
    .eq("status", "active");

  if (q) {
    query = query.ilike(
      q.includes("@") ? "email" : "full_name",
      "%" + q + "%"
    );
  }

  if (
    role === "admin" ||
    role === "staff" ||
    role === "accountable_officer"
  ) {
    query = query.eq("role", role);
  }

  const { data, count, error } = verified
    ? await query
        .order("full_name", { ascending: sort === "asc" })
        .order("id")
        .range((page - 1) * size, page * size - 1)
    : { data: [], count: 0, error: null };

  const admin = verified ? createAdminClient() : null;

  const users = admin
    ? await Promise.all((data ?? []).map(async profile => {

        const { data: authData, error: authError } =
          await admin.auth.admin.getUserById(profile.id);

        const user = authData?.user;

        const review =
          configured &&
          !authError &&
          user?.email &&
          user.email.toLowerCase() ===
            profile.email?.toLowerCase()

            ? await reviewDuoAccount(
                profile.id,
                user.email,
                typeof user.app_metadata?.gso_duo_user_id === "string"
                  ? user.app_metadata.gso_duo_user_id
                  : undefined,
                duoRequired(
                  user.email,
                  user.app_metadata
                )
              )

            : null;

        return {
          ...profile,
          review,
          available: !authError && Boolean(user),
          required: user
            ? duoRequired(user.email, user.app_metadata)
            : false,
          invited: Boolean(
            user?.app_metadata?.gso_duo_enrollment_sent_at
          )
        };
      }))
    : [];

  const pages = Math.max(1, Math.ceil((count ?? 0) / size));

  function pageUrl(number: number) {
    return PAGE + "?" + new URLSearchParams({
      q, role, sort, page: String(number)
    }).toString();
  }

  const messages: Record<string, string> = {
    sent: "Enrollment email sent. Ask the user to register their phone.",
    enabled: "Duo requirement enabled for the registered account.",
    failed: "Enrollment failed. Check Duo configuration and the server terminal.",
    partial: "Duo provisioning completed but account activation failed. Contact the administrator.",
    invalid: "Invalid or unauthorized account selection.",
    config: "Duo Admin API is not configured.",
    unverified: "A Duo-verified administrator session is required.",
    wait: "Please wait five minutes before resending enrollment."
  };

  const result = typeof params.result === "string"
    ? params.result : "";

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <ShieldCheck className="h-7 w-7" />
            2FA Enrollment
          </h1>

          <p className="text-sm text-muted-foreground">
            Manage trusted device enrollment for GSO-PMS users.
          </p>
        </div>

        <Link
          href="/dashboard/settings"
          className="rounded-md border px-4 py-2 text-sm"
        >
          User Accounts
        </Link>
      </div>

      {!verified && (
        <div className="rounded-lg border p-4 text-sm">
          Sign in with a Duo-verified administrator account
          to manage enrollment.
        </div>
      )}

      {!configured && (
        <p className="rounded-lg border p-4 text-destructive">
          Duo Admin API is not configured.
        </p>
      )}

      {messages[result] && (
        <p role="status" className={
          "rounded-lg border p-4 text-sm " +
          (["sent", "enabled"].includes(result)
            ? "text-emerald-600"
            : "text-destructive")
        }>
          {messages[result]}
        </p>
      )}

      {verified && (
        <section className="space-y-4 rounded-xl border bg-card p-4">

          <form method="get" className="grid gap-3 md:grid-cols-4">

            <input
              name="q"
              defaultValue={q}
              placeholder="Search name or email..."
              className="rounded-md border bg-background px-3 py-2 text-sm"
            />

            <select
              name="role"
              defaultValue={role}
              className="rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="all">All Roles</option>
              <option value="admin">Administrator</option>
              <option value="staff">Staff</option>
              <option value="accountable_officer">
                Accountable Officer
              </option>
            </select>

            <select
              name="sort"
              defaultValue={sort}
              className="rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="asc">Name Ascending</option>
              <option value="desc">Name Descending</option>
            </select>

            <button className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
              Apply
            </button>

          </form>

          {error && (
            <p className="text-destructive">
              Unable to load user accounts.
            </p>
          )}

          <div className="grid gap-4 lg:grid-cols-2">

            {users.map(user => (
              <article key={user.id}
                className="space-y-3 rounded-lg border p-4">

                <div className="flex items-center gap-3">

                  <Smartphone className="h-6 w-6 shrink-0" />

                  <div className="min-w-0">
                    <p className="font-semibold">
                      {user.full_name}
                    </p>

                    <p className="break-all text-sm text-muted-foreground">
                      {user.email}
                    </p>

                    <p className="text-xs capitalize">
                      {user.role.replaceAll("_", " ")}
                    </p>
                  </div>

                </div>

                <p className="text-sm font-medium">
                  {user.review?.label ??
    "Duo Status Unavailable"}
                </p>

                

                {user.review && (
                  <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">

                    <div className="flex justify-between gap-3">
                      <span>Registered Devices</span>
                      <span>{user.review.phones}</span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span>Duo Push Device</span>
                      <span>
                        {user.review.pushReady
                          ? "Activated"
                          : "Not Confirmed"}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3">
                      <span>GSO-PMS Group</span>
                      <span>
                        {user.review.groupMember
                          ? "Member"
                          : "Not Confirmed"}
                      </span>
                    </div>

                  </div>
                )}

                {user.review?.kind === "review" && (

                  <details className="space-y-3 rounded-lg border p-3">

                    <summary className="cursor-pointer text-sm font-medium">
                      Review Existing Duo Account
                    </summary>

                    <div className="space-y-3 pt-3 text-sm">

                      <p>
                        Verify this employee and their
                        registered authentication device
                        in the Cisco Duo Admin Panel.
                      </p>

                      <p>
                        Confirm identity, username, email,
                        account status, device ownership,
                        and GSO-PMS group membership.
                      </p>

                      {user.review.marker && (

                        <div className="space-y-2 rounded-md border p-3">

                          <p className="font-medium">
                            Profile Reference for Verified Linking
                          </p>

                          <code className="block break-all text-xs">
                            {user.review.marker}
                          </code>

                          <p className="text-xs text-muted-foreground">
                            Only an authorized Duo administrator
                            may approve and record the profile
                            reference after independently
                            verifying the employee and device.
                          </p>

                        </div>

                      )}

                      <a
                        href="https://admin.duosecurity.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex rounded-md border px-3 py-2"
                      >
                        Open Cisco Duo Admin Panel
                      </a>

                      <p className="text-xs text-muted-foreground">
                        Refresh this page after the
                        administrator completes the review.
                      </p>

                    </div>

                  </details>

                )}

                {user.review?.kind === "linked" && (

                  <a
                    href="https://admin.duosecurity.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-md border px-4 py-2 text-center text-sm"
                  >
                    Manage Trusted Device
                  </a>

                )}

{configured &&
                  user.available &&
                  user.id !== administrator.id &&
                  ["new", "pending", "ready"].includes(
                    user.review?.kind ?? ""
                  ) &&
                  (
                    <form action={enrollUser} className="space-y-3">

                      <input type="hidden"
                        name="user_id" value={user.id} />

                      <label className="flex items-start gap-2 text-sm">

                        <input type="checkbox"
                          name="confirmed" value="yes" required />

                        I verified the identity and email
                        address of this employee.

                      </label>

                      <button type="submit"
                        className="w-full rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">

                        {user.review?.kind === "ready"
                          ? "Link Reviewed Duo Account"
                          : user.review?.kind === "pending" && user.invited
                            ? "Resend Enrollment"
                            : "Send 2FA Enrollment"}

                      </button>
                    </form>
                  )}

              </article>
            ))}

          </div>

          {!users.length && !error && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No matching accounts.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">

            <p className="text-sm text-muted-foreground">
              {count ?? 0} records
            </p>

            <div className="flex items-center gap-3 text-sm">

              {page > 1 && (
                <Link href={pageUrl(page - 1)}>
                  Previous
                </Link>
              )}

              <span>Page {page} of {pages}</span>

              {page < pages && (
                <Link href={pageUrl(page + 1)}>
                  Next
                </Link>
              )}

            </div>

          </div>

        </section>
      )}

    </div>
  );
}
