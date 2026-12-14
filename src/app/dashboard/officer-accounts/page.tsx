import Link from "next/link";

import { requireAdmin } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

import {
  allRows,
  makeList,
  RecordListTools,
  type ListParams
} from "@/components/record-list-tools";

import {
  OfficerActionForm
} from "@/components/officer-action-form";

import {
  linkOfficerAccount
} from "./actions";

export const dynamic = "force-dynamic";

const field =
  "min-h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

export default async function OfficerAccountsPage({
  searchParams
}: {
  searchParams: Promise<ListParams>;
}) {

  await requireAdmin();

  const params = await searchParams;

  const supabase = await createClient();

  const [
    { data: profiles },
    { data: officers },
    { data: offices }
  ] = await Promise.all([

    allRows(
      supabase
        .from("profiles")
        .select(
          "id, full_name, email, role, status, accountable_officer_id"
        )
        .order("id")
    ),

    allRows(
      supabase
        .from("accountable_officers")
        .select(
          "officer_id, first_name, last_name, office_id, status"
        )
        .order("officer_id")
    ),

    allRows(
      supabase
        .from("offices")
        .select("office_id, office_name").is("archived_at", null)
        .order("office_id")
    )

  ]);

  const linked = profiles.filter(
    p => p.role === "accountable_officer"
  );

  const linkedIds = new Set(
    linked.map(p => p.accountable_officer_id)
  );

  const availableLogins = profiles.filter(
    p =>
      p.role === "staff" &&
      p.status === "active" &&
      p.accountable_officer_id === null
  );

  const availableOfficers = officers.filter(
    o =>
      o.status === "active" &&
      o.office_id !== null &&
      !linkedIds.has(o.officer_id)
  );

  const officeNames = new Map(
    offices.map(o => [
      o.office_id,
      o.office_name
    ])
  );

  const records = linked.map(profile => {

    const officer = officers.find(
      o =>
        o.officer_id ===
        profile.accountable_officer_id
    );

    return {
      ...profile,

      officer_name: officer
        ? officer.first_name + " " + officer.last_name
        : "Not available",

      office_name: officeNames.get(
        officer?.office_id ?? -1
      ) ?? "Unassigned"
    };

  });

  const model = makeList(
    records,
    params,
    "officerAccounts",
    ["full_name", "email", "officer_name", "office_name"],
    ["Status|status", "Department|office_name"],
    [
      "Full name|full_name",
      "Officer|officer_name",
      "Department|office_name"
    ]
  );


  return (

    <div className="space-y-6">

      <div>

        <h1 className="text-2xl font-bold">
          Accountable Officer Accounts
        </h1>

        <p className="text-sm text-muted-foreground">

          Link a login account to an existing
          accountable officer and assigned office.

        </p>

      </div>


      <div className="space-y-3 rounded-xl border bg-card p-4">

        <h2 className="font-semibold">
          Create Officer Login
        </h2>

        <p className="text-sm text-muted-foreground">

          First create a temporary Staff account in
          Settings. Do not share its credentials until
          it has been linked below.

        </p>

        <Link
          href="/dashboard/settings"
          className="inline-flex rounded-md border px-4 py-2 text-sm hover:bg-muted"
        >
          Open User Settings
        </Link>

      </div>


      <div className="space-y-4 rounded-xl border bg-card p-4">

        <h2 className="font-semibold">
          Link Accountable Officer
        </h2>

        {availableLogins.length &&
         availableOfficers.length ? (

          <OfficerActionForm
            submitAction={linkOfficerAccount}
            submitLabel="Activate Accountable Officer Role"
            successMessage="Accountable Officer role activated."
            resetOnSuccess
          >

            <label className="block space-y-1 text-sm">

              <span>Login Account *</span>

              <select
                name="user_id"
                className={field}
                required
                defaultValue=""
              >

                <option value="">
                  Select an unlinked Staff login
                </option>

                {availableLogins.map(user => (

                  <option key={user.id} value={user.id}>

                    {user.full_name ?? user.email}
                    {" - "}
                    {user.email}

                  </option>

                ))}

              </select>

            </label>

            <label className="block space-y-1 text-sm">

              <span>Accountable Officer *</span>

              <select
                name="officer_id"
                className={field}
                required
                defaultValue=""
              >

                <option value="">
                  Select accountable officer
                </option>

                {availableOfficers.map(officer => (

                  <option
                    key={officer.officer_id}
                    value={officer.officer_id}
                  >

                    {officer.first_name}
                    {" "}
                    {officer.last_name}
                    {" - "}
                    {
                      officeNames.get(
                        officer.office_id ?? -1
                      ) ?? "Unassigned"
                    }

                  </option>

                ))}

              </select>

            </label>

            <p className="text-xs text-muted-foreground">

              This changes the selected login to
              Accountable Officer and removes access
              to the regular GSO dashboard.

            </p>

          </OfficerActionForm>

        ) : (

          <p className="text-sm text-muted-foreground">

            An available Staff login and an active,
            unlinked accountable officer are required.

          </p>

        )}

      </div>


      <div className="space-y-4 rounded-xl border bg-card p-4">

        <h2 className="font-semibold">
          Registered Officer Accounts
        </h2>

        <RecordListTools model={model} />

        <div className="overflow-x-auto">

          <table className="w-full min-w-[700px] text-sm">

            <thead>

              <tr className="border-b text-left">

                <th className="p-3">Login Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Officer</th>
                <th className="p-3">Department</th>
                <th className="p-3">Status</th>

              </tr>

            </thead>

            <tbody>

              {model.rows.map(row => (

                <tr key={row.id} className="border-b">

                  <td className="p-3">
                    {row.full_name}
                  </td>

                  <td className="p-3">
                    {row.email}
                  </td>

                  <td className="p-3 font-medium">
                    {row.officer_name}
                  </td>

                  <td className="p-3">
                    {row.office_name}
                  </td>

                  <td className="p-3 capitalize">
                    {row.status}
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {!model.rows.length && (

          <p className="py-4 text-center text-sm text-muted-foreground">
            No officer accounts found.
          </p>

        )}

      </div>

    </div>

  );

}
