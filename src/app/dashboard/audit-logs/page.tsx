import Link from "next/link";

import {
  ClipboardList,
  ShieldCheck,
  Users
} from "lucide-react";

import { requireAdmin } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const dynamic = "force-dynamic";

type Params = Record<
  string,
  string | string[] | undefined
>;

type AuditRow = {
  event_id: string;
  actor_name: string;
  actor_role: string;
  module: string;
  action: string;
  record_label: string | null;
  changed_fields: string[];
  created_at: string;
  previous_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  reason?: string | null;
};

type AuditResult = {
  total: number;
  all_total: number;
  admin_total: number;
  staff_total: number;
  rows: AuditRow[];
};

const modules = [
  "Authentication",
  "Property Assets",
  "Movement & Issuance",
  "PAR/ICS Records",
  "Disposal & Write-off",
  "Accountable Officers",
  "Alerts",
  "QR Stickers",
  "Maintenance",
  "Office Personnel",
  "Internal Assignments",
  "User Management",
  "Settings"
];

const actions = [
  "Login",
  "Logout",
  "Created",
  "Updated",
  "Deleted",
  "Issued",
  "Returned",
  "Transferred",
  "Archived",
  "Restored",
  "Resolved",
  "Marked Read",
  "QR Issued",
  "QR Reprinted",
  "Role Changed",
  "Activated",
  "Deactivated"
];

const selectClass =
  "min-h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm";

function actionColor(action: string) {

  if ([
    "Deleted",
    "Deactivated"
  ].includes(action)) {
    return "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300";
  }

  if ([
    "Updated",
    "Role Changed",
    "QR Reprinted",
    "Archived"
  ].includes(action)) {
    return "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
  }

  if ([
    "Created",
    "Resolved",
    "Issued",
    "QR Issued",
    "Restored",
    "Activated"
  ].includes(action)) {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300";
  }

  return "bg-muted text-foreground";

}

function ChangeDetails({ row }: { row: AuditRow }) {
  const keys = Object.keys(row.new_values ?? {});
  return <div className="mt-2 space-y-2 text-xs break-words">
    {row.reason && <p>Archive reason: {row.reason}</p>}
    {keys.map(key => <div key={key} className="rounded border p-2">
      <p className="font-medium">{key.replaceAll("_", " ")}</p>
      <p>Before: {String(row.previous_values?.[key] ?? "—")}</p>
      <p>After: {String(row.new_values?.[key] ?? "—")}</p>
    </div>)}
    {!keys.length && !row.reason && <p>No detailed values captured for this event.</p>}
  </div>;
}

export default async function AuditLogsPage({
  searchParams
}: {
  searchParams: Promise<Params>;
}) {

  await requireAdmin();

  const params = await searchParams;

  const get = (name: string) => {
    const value = params[name];
    return typeof value === "string" ? value : "";
  };

  const q = get("q").slice(0, 200);

  const module =
    modules.includes(get("module"))
      ? get("module")
      : "";

  const action =
    actions.includes(get("action"))
      ? get("action")
      : "";

  const roles = [
    "admin",
    "staff",
    "accountable_officer",
    "system",
    "Not captured"
  ];

  const role =
    roles.includes(get("role"))
      ? get("role")
      : "";

  const sort =
    get("sort") === "asc" ? "asc" : "desc";

  const size =
    [10, 25, 50, 100].includes(Number(get("size")))
      ? Number(get("size"))
      : 10;

  const requestedPage = Math.max(
    1,
    Math.min(
      1000000,
      Math.floor(Number(get("page")) || 1)
    )
  );

  const supabase = await createClient();

  const load = (page: number) =>
    supabase.rpc("gso_read_audit_logs", {
      p_search: q,
      p_module: module,
      p_action: action,
      p_role: role,
      p_sort: sort,
      p_page: page,
      p_size: size
    });

  let page = requestedPage;

  let response = await load(page);

  let result = response.data as unknown as AuditResult | null;

  if (!response.error && result) {

    const lastPage = Math.max(
      1,
      Math.ceil(result.total / size)
    );

    if (page > lastPage) {

      page = lastPage;

      response = await load(page);

      result = response.data as unknown as AuditResult | null;

    }

  }

  if (response.error || !result ||
      !Array.isArray(result.rows)) {

    console.error(
      "AUDIT LOGS ERROR:",
      response.error
    );

    return (

      <div className="space-y-4">

        <h1 className="text-2xl font-bold">
          Audit Logs
        </h1>

        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >

          Unable to load audit logs.
          Check the Supabase setup and try again.

        </p>

      </div>

    );

  }

  const rows = result.rows;

  const total = Number(result.total);

  const pages = Math.max(
    1,
    Math.ceil(total / size)
  );

  function href(next: number) {

    const query = new URLSearchParams({
      q,
      module,
      action,
      role,
      sort,
      size: String(size),
      page: String(next)
    });

    return "/dashboard/audit-logs?" +
      query.toString();

  }

  return (

    <div className="min-w-0 space-y-6">

      <div>

        <h1 className="text-2xl font-bold tracking-tight">
          Audit Logs
        </h1>

        <p className="text-sm text-muted-foreground">
          Monitor system activities and user accountability.
        </p>

      </div>


      {/* SUMMARY CARDS */}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">

        {[
          {
            title: "Total Activities",
            value: result.all_total,
            icon: ClipboardList
          },
          {
            title: "Admin Activities",
            value: result.admin_total,
            icon: ShieldCheck
          },
          {
            title: "Staff Activities",
            value: result.staff_total,
            icon: Users
          }
        ].map(item => (

          <div
            key={item.title}
            className="flex items-center justify-between gap-3 rounded-xl border bg-card p-5 shadow-sm"
          >

            <div className="min-w-0">

              <p className="text-sm text-muted-foreground">
                {item.title}
              </p>

              <p className="mt-2 text-3xl font-bold tabular-nums">
                {Number(item.value).toLocaleString()}
              </p>

            </div>

            <item.icon className="h-7 w-7 shrink-0 text-muted-foreground" />

          </div>

        ))}

      </div>


      {/* SEARCH, SORT AND FILTERS */}

      <div className="space-y-4 rounded-xl border bg-card p-4">

        <form
          method="get"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
        >

          <label className="space-y-1 text-sm font-medium">

            Search

            <Input
              name="q"
              type="search"
              defaultValue={q}
              maxLength={200}
              placeholder="Search user, asset code or action..."
            />

          </label>


          <label className="space-y-1 text-sm font-medium">

            Module

            <select
              name="module"
              defaultValue={module}
              className={selectClass}
            >

              <option value="">
                All Modules
              </option>

              {modules.map(value => (
                <option key={value}>
                  {value}
                </option>
              ))}

            </select>

          </label>


          <label className="space-y-1 text-sm font-medium">

            Action

            <select
              name="action"
              defaultValue={action}
              className={selectClass}
            >

              <option value="">
                All Actions
              </option>

              {actions.map(value => (
                <option key={value}>
                  {value}
                </option>
              ))}

            </select>

          </label>


          <label className="space-y-1 text-sm font-medium">

            User Role

            <select
              name="role"
              defaultValue={role}
              className={selectClass}
            >

              <option value="">
                All Roles
              </option>

              {roles.map(value => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}

            </select>

          </label>


          <label className="space-y-1 text-sm font-medium">

            Sort by Date

            <select
              name="sort"
              defaultValue={sort}
              className={selectClass}
            >

              <option value="desc">
                Newest First
              </option>

              <option value="asc">
                Oldest First
              </option>

            </select>

          </label>


          <label className="space-y-1 text-sm font-medium">

            Records per page

            <select
              name="size"
              defaultValue={size}
              className={selectClass}
            >

              {[10, 25, 50, 100].map(value => (
                <option key={value}>
                  {value}
                </option>
              ))}

            </select>

          </label>


          <div className="flex flex-wrap gap-2">

            <Button type="submit">
              Apply Filters
            </Button>

            <Link
              href="/dashboard/audit-logs"
              className="inline-flex min-h-9 items-center rounded-md border px-4 text-sm hover:bg-muted"
            >
              Reset
            </Link>

          </div>

        </form>


        {/* DESKTOP TABLE */}

        <div className="hidden max-w-full overflow-x-auto lg:block">

          <table className="w-full min-w-[850px] text-sm">

            <thead>

              <tr className="border-b text-left">

                <th className="p-3">Date & Time</th>
                <th className="p-3">Performed By</th>
                <th className="p-3">Role</th>
                <th className="p-3">Action</th>
                <th className="p-3">Module</th>
                <th className="p-3">Affected Record</th>
                <th className="p-3">Details</th>

              </tr>

            </thead>

            <tbody>

              {rows.map(row => (

                <tr
                  key={row.event_id}
                  className="border-b align-top hover:bg-muted/30"
                >

                  <td className="whitespace-nowrap p-3">

                    {new Date(row.created_at)
                      .toLocaleString("en-PH", {
                        timeZone: "Asia/Manila"
                      })}

                  </td>

                  <td className="p-3 font-medium">
                    {row.actor_name}
                  </td>

                  <td className="p-3 capitalize">
                    {row.actor_role}
                  </td>

                  <td className="p-3">

                    <span className={
                      "inline-flex rounded-full px-2 py-1 text-xs font-medium " +
                      actionColor(row.action)
                    }>

                      {row.action}

                    </span>

                  </td>

                  <td className="p-3">
                    {row.module}
                  </td>

                  <td className="p-3 break-words">
                    {row.record_label || "N/A"}
                  </td>

                  <td className="max-w-xs p-3">

                    <details>

                      <summary className="cursor-pointer text-sm font-medium">

                        View Details

                      </summary>

                      <div className="mt-2 space-y-1 text-xs text-muted-foreground">

                        <p>
                          Activity ID: {row.event_id}
                        </p>

                        <p>
                          Changed fields:
                        </p>

                        <p className="break-words">

                          {row.changed_fields.length
                            ? row.changed_fields
                                .map(field =>
                                  field.replaceAll("_", " ")
                                )
                                .join(", ")
                            : "Not applicable"}

                        </p>

                      </div>

                      <ChangeDetails row={row} />
                    </details>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>


        {/* RESPONSIVE MOBILE CARDS */}

        <div className="space-y-3 lg:hidden">

          {rows.map(row => (

            <div
              key={row.event_id}
              className="space-y-3 rounded-lg border p-4"
            >

              <div className="flex flex-wrap items-center justify-between gap-2">

                <p className="font-semibold">
                  {row.actor_name}
                </p>

                <span className={
                  "rounded-full px-2 py-1 text-xs font-medium " +
                  actionColor(row.action)
                }>

                  {row.action}

                </span>

              </div>

              <div className="space-y-1 text-sm">

                <p>Role: {row.actor_role}</p>

                <p>Module: {row.module}</p>

                <p className="break-words">
                  Record: {row.record_label || "N/A"}
                </p>

                <p className="text-xs text-muted-foreground">

                  {new Date(row.created_at)
                    .toLocaleString("en-PH", {
                      timeZone: "Asia/Manila"
                    })}

                </p>

              </div>

              <details>

                <summary className="cursor-pointer text-sm font-medium">

                  View Details

                </summary>

                <p className="mt-2 break-words text-xs text-muted-foreground">

                  Changed fields: {
                    row.changed_fields.length
                      ? row.changed_fields
                          .map(field =>
                            field.replaceAll("_", " ")
                          )
                          .join(", ")
                      : "Not applicable"
                  }

                </p>

                <ChangeDetails row={row} />
                    </details>

            </div>

          ))}

        </div>


        {/* EMPTY STATE */}

        {!rows.length && (

          <div className="py-10 text-center">

            <ClipboardList className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />

            <p className="font-medium">
              No audit logs found.
            </p>

            <p className="text-sm text-muted-foreground">
              New system activities will appear here.
            </p>

          </div>

        )}


        {/* PAGINATION */}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">

          <p className="text-muted-foreground">

            Showing {total ? (page - 1) * size + 1 : 0}
            {" - "}
            {Math.min(page * size, total)}
            {" of "}
            {total} records

          </p>

          <div className="flex items-center gap-2">

            {page > 1 ? (

              <Link
                href={href(page - 1)}
                className="rounded-md border px-3 py-2 hover:bg-muted"
              >
                Previous
              </Link>

            ) : (

              <span className="rounded-md border px-3 py-2 opacity-40">
                Previous
              </span>

            )}

            <span>
              Page {page} of {pages}
            </span>

            {page < pages ? (

              <Link
                href={href(page + 1)}
                className="rounded-md border px-3 py-2 hover:bg-muted"
              >
                Next
              </Link>

            ) : (

              <span className="rounded-md border px-3 py-2 opacity-40">
                Next
              </span>

            )}

          </div>

        </div>

      </div>


      <p className="text-xs text-muted-foreground">

        Audit logs are read-only. Passwords and
        authentication tokens are not displayed.
        Authentication events depend on Supabase
        Auth audit-log storage.

      </p>

    </div>

  );

}
