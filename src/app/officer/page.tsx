import { ArchiveButton } from "@/components/archive-button";
import {
  Boxes,
  Users,
  UserCheck,
  Package,
  LogOut
} from "lucide-react";

import { requireOfficer } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/app/dashboard/actions";

import {
  makeList,
  RecordListTools,
  type ListParams
} from "@/components/record-list-tools";

import {
  OfficerActionForm
} from "@/components/officer-action-form";

import {
  addOfficePersonnel,
  assignOfficeAsset, editOfficePersonnel, archiveOfficePersonnel
} from "./actions";

export const dynamic = "force-dynamic";

type Asset = {
  asset_id: number;
  assignment_id: number;
  asset_code: string;
  asset_name: string;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  asset_condition: string | null;
  assigned_date: string;
  personnel_id: number | null;
  personnel_name: string | null;
  internal_status: string;
};

type Personnel = {
  personnel_id: number;
  full_name: string;
  employee_no: string | null;
  position: string | null;
  created_at: string;
};

type History = {
  internal_assignment_id: number;
  asset_code: string;
  asset_name: string;
  action: string;
  personnel_name: string | null;
  remarks: string | null;
  created_at: string;
};

type Snapshot = {
  officer_name: string;
  office_name: string;
  assets: Asset[];
  personnel: Personnel[];
  history: History[];
};

const field =
  "min-h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm";

function formatDate(value: string) {

  return new Date(value).toLocaleDateString(
    "en-PH",
    {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "short",
      day: "numeric"
    }
  );

}


export default async function OfficerDashboard({
  searchParams
}: {
  searchParams: Promise<ListParams>;
}) {

  const profile = await requireOfficer();

  const params = await searchParams;

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "gso_ao_snapshot"
  );

  const result = data as unknown as Snapshot | null;

  if (
    error ||
    !result ||
    !Array.isArray(result.assets) ||
    !Array.isArray(result.personnel) ||
    !Array.isArray(result.history)
  ) {

    console.error("OFFICER DASHBOARD:", error);

    return (

      <main className="mx-auto max-w-3xl space-y-4 p-6">

        <h1 className="text-2xl font-bold">
          Accountable Officer
        </h1>

        <p className="rounded-lg border border-destructive/40 p-4 text-sm text-destructive">

          Unable to load your office.
          Contact the GSO Administrator to verify
          your officer record and assigned department.

        </p>

        <form action={logout}>

          <button
            className="rounded-md border px-4 py-2 text-sm"
            type="submit"
          >
            Sign Out
          </button>

        </form>

      </main>

    );

  }

  const assets = result.assets;
  const personnel = result.personnel;

  const assigned = assets.filter(
    a => a.personnel_id !== null
  ).length;


  // SEARCH, SORT, FILTER AND PAGINATION

  const assetList = makeList(
    assets,
    params,
    "myAssets",
    [
      "asset_code",
      "asset_name",
      "brand",
      "model",
      "serial_number",
      "personnel_name",
      "asset_condition"
    ],
    [
      "Assignment status|internal_status",
      "Condition|asset_condition"
    ],
    [
      "Asset name|asset_name",
      "Asset code|asset_code",
      "Issued date|assigned_date",
      "Assigned personnel|personnel_name"
    ]
  );

  const peopleList = makeList(
    personnel,
    params,
    "myPersonnel",
    ["full_name", "employee_no", "position"],
    ["Position|position"],
    [
      "Full name|full_name",
      "Employee number|employee_no",
      "Date added|created_at"
    ]
  );

  const historyList = makeList(
    result.history,
    params,
    "myHistory",
    [
      "asset_code",
      "asset_name",
      "personnel_name",
      "action",
      "remarks"
    ],
    ["Action|action"],
    [
      "Date|created_at",
      "Asset name|asset_name",
      "Personnel|personnel_name"
    ]
  );


  return (

    <div className="min-h-dvh bg-background text-foreground">

      {/* TOP NAVIGATION */}

      <header className="border-b bg-card">

        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">

          <div>

            <p className="font-bold">
              GSO-PMS
            </p>

            <p className="text-xs text-muted-foreground">
              Municipality of Villanueva
            </p>

          </div>

          <div className="flex flex-wrap items-center gap-4">

            <div>

              <p className="text-sm font-semibold">
                {profile.full_name}
              </p>

              <p className="text-xs text-muted-foreground">
                Accountable Officer
              </p>

            </div>

            <a
      href="/account"
      className="rounded-md border px-3 py-2 text-sm hover:bg-muted"
    >
      My Account
    </a>
    <form action={logout}>

              <button
                type="submit"
                className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"
              >

                <LogOut className="h-4 w-4" />
                Sign Out

              </button>

            </form>

          </div>

        </div>

      </header>


      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-6">

        <div>

          <h1 className="text-2xl font-bold">
            Accountable Officer Dashboard
          </h1>

          <p className="mt-1 font-medium">
            {result.office_name}
          </p>

          <p className="text-sm text-muted-foreground">

            Manage the assets officially issued to
            { " " }{result.officer_name}.

          </p>

        </div>


        {/* SUMMARY CARDS */}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

          {[
            {
              title: "My Issued Assets",
              value: assets.length,
              icon: Boxes
            },
            {
              title: "Assigned to Personnel",
              value: assigned,
              icon: UserCheck
            },
            {
              title: "Unassigned Assets",
              value: assets.length - assigned,
              icon: Package
            },
            {
              title: "Office Personnel",
              value: personnel.length,
              icon: Users
            }
          ].map(card => (

            <div
              key={card.title}
              className="flex items-center justify-between gap-3 rounded-xl border bg-card p-5"
            >

              <div>

                <p className="text-sm text-muted-foreground">
                  {card.title}
                </p>

                <p className="mt-2 text-3xl font-bold">
                  {card.value}
                </p>

              </div>

              <card.icon className="h-7 w-7 shrink-0 text-muted-foreground" />

            </div>

          ))}

        </div>


        <nav className="flex flex-wrap gap-2">

          {[
            ["#issued-assets", "My Issued Assets"],
            ["#personnel", "Office Personnel"],
            ["#history", "Assignment History"]
          ].map(([href, label]) => (

            <a
              key={href}
              href={href}
              className="rounded-md border px-4 py-2 text-sm hover:bg-muted"
            >
              {label}
            </a>

          ))}

        </nav>


        {/* ISSUED ASSETS */}

        <section
          id="issued-assets"
          className="min-w-0 space-y-4 rounded-xl border bg-card p-4"
        >

          <div>

            <h2 className="text-xl font-semibold">
              My Issued Assets
            </h2>

            <p className="text-sm text-muted-foreground">

              Only properties currently issued
              to your officer record are displayed.

            </p>

          </div>

          <RecordListTools model={assetList} />

          {!assetList.rows.length && (

            <p className="py-6 text-center text-sm text-muted-foreground">
              No matching issued assets.
            </p>

          )}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">

            {assetList.rows.map(asset => (

              <article
                key={asset.asset_id}
                className="min-w-0 space-y-3 rounded-lg border p-4"
              >

                <div className="flex flex-wrap items-start justify-between gap-2">

                  <div className="min-w-0">

                    <p className="break-words font-semibold">
                      {asset.asset_name}
                    </p>

                    <p className="text-sm text-muted-foreground">
                      {asset.asset_code}
                    </p>

                  </div>

                  <span className={
                    "rounded-full px-2 py-1 text-xs font-medium " +
                    (asset.personnel_id !== null
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-800")
                  }>

                    {asset.internal_status}

                  </span>

                </div>

                <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">

                  <p>
                    Brand: {asset.brand ?? "N/A"}
                  </p>

                  <p>
                    Model: {asset.model ?? "N/A"}
                  </p>

                  <p className="break-words">
                    Serial: {asset.serial_number ?? "N/A"}
                  </p>

                  <p>
                    Condition: {asset.asset_condition ?? "Not assessed"}
                  </p>

                  <p>
                    Issued: {formatDate(asset.assigned_date)}
                  </p>

                </div>

                <div className="rounded-md bg-muted/30 p-3">

                  <p className="text-xs text-muted-foreground">
                    Currently assigned to
                  </p>

                  <p className="font-medium">
                    {asset.personnel_name ?? "Accountable Officer"}
                  </p>

                </div>

                <details className="rounded-md border p-3">

                  <summary className="cursor-pointer text-sm font-semibold">

                    {asset.personnel_id !== null
                      ? "Reassign / Remove Assignment"
                      : "Assign to Personnel"}

                  </summary>

                  <div className="mt-3">

                    <OfficerActionForm
                      key={asset.asset_id + ":" + asset.personnel_id}
                      submitAction={assignOfficeAsset}
                      submitLabel="Save Assignment"
                      successMessage="Internal assignment updated."
                    >

                      <input
                        type="hidden"
                        name="asset_id"
                        value={asset.asset_id}
                      />

                      <input
                        type="hidden"
                        name="assignment_id"
                        value={asset.assignment_id}
                      />

                      <label className="block space-y-1 text-sm">

                        <span className="font-medium">
                          Office Personnel
                        </span>

                        <select
                          className={field}
                          name="personnel_id"
                          defaultValue={
                            asset.personnel_id?.toString() ?? ""
                          }
                        >

                          <option value="">
                            Keep with Accountable Officer
                          </option>

                          {personnel.map(person => (

                            <option
                              key={person.personnel_id}
                              value={person.personnel_id}
                            >

                              {person.full_name}
                              {person.position
                                ? " - " + person.position
                                : ""}

                            </option>

                          ))}

                        </select>

                      </label>

                      <label className="block space-y-1 text-sm">

                        <span className="font-medium">
                          Remarks
                        </span>

                        <textarea
                          name="remarks"
                          maxLength={1000}
                          rows={3}
                          className={field}
                          placeholder="Optional assignment notes"
                        />

                      </label>

                      <p className="text-xs text-muted-foreground">

                        This is an internal assignment,
                        not a new official PAR or ICS.

                      </p>

                    </OfficerActionForm>

                  </div>

                </details>

              </article>

            ))}

          </div>

        </section>


        {/* OFFICE PERSONNEL */}

        <section
          id="personnel"
          className="min-w-0 space-y-4 rounded-xl border bg-card p-4"
        >

          <div>

            <h2 className="text-xl font-semibold">
              Office Personnel
            </h2>

            <p className="text-sm text-muted-foreground">

              Register employees within
              { " " }{result.office_name}.

            </p>

          </div>

          <details className="rounded-lg border p-4">

            <summary className="cursor-pointer font-semibold">
              + Add Personnel
            </summary>

            <div className="mt-4">

              <OfficerActionForm
                submitAction={addOfficePersonnel}
                submitLabel="Add Personnel"
                successMessage="Personnel successfully added."
                resetOnSuccess
              >

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                  <label className="block space-y-1 text-sm">

                    <span>Full Name *</span>

                    <input
                      name="full_name"
                      className={field}
                      required
                      minLength={2}
                      maxLength={150}
                      placeholder="Employee full name"
                    />

                  </label>

                  <label className="block space-y-1 text-sm">

                    <span>Employee Number</span>

                    <input
                      name="employee_no"
                      className={field}
                      maxLength={50}
                      placeholder="Employee ID"
                    />

                  </label>

                  <label className="block space-y-1 text-sm">

                    <span>Position</span>

                    <input
                      name="position"
                      className={field}
                      maxLength={150}
                      placeholder="Job position"
                    />

                  </label>

                  <label className="block space-y-1 text-sm">

                    <span>Department</span>

                    <input
                      className={field + " bg-muted"}
                      value={result.office_name}
                      readOnly
                    />

                  </label>

                </div>

              </OfficerActionForm>

            </div>

          </details>

          <RecordListTools model={peopleList} />

          <div className="overflow-x-auto">

            <table className="w-full min-w-[550px] text-sm">

              <thead>

                <tr className="border-b text-left">

                  <th className="p-3">Full Name</th>
                  <th className="p-3">Employee No.</th>
                  <th className="p-3">Position</th>
                  <th className="p-3">My Assets Assigned</th><th className="p-3">Actions</th>

                </tr>

              </thead>

              <tbody>

                {peopleList.rows.map(person => (

                  <tr
                    key={person.personnel_id}
                    className="border-b"
                  >

                    <td className="p-3 font-medium">
                      {person.full_name}
                    </td>

                    <td className="p-3">
                      {person.employee_no ?? "N/A"}
                    </td>

                    <td className="p-3">
                      {person.position ?? "N/A"}
                    </td>

                    <td className="p-3">

                      {
                        assets.filter(
                          a =>
                            a.personnel_id ===
                            person.personnel_id
                        ).length
                      }

                    </td>
                    <td className="p-3"><details><summary className="cursor-pointer">Edit</summary><OfficerActionForm submitAction={editOfficePersonnel.bind(null,person.personnel_id)} submitLabel="Save changes"><label className="block">Name<input required name="full_name" defaultValue={person.full_name} className="block w-full rounded border p-2" /></label><label className="block">Employee number<input name="employee_no" defaultValue={person.employee_no ?? ""} className="block w-full rounded border p-2" /></label><label className="block">Position<input name="position" defaultValue={person.position ?? ""} className="block w-full rounded border p-2" /></label></OfficerActionForm></details><ArchiveButton action={archiveOfficePersonnel.bind(null,person.personnel_id)} showLabel /></td>
                  </tr>

                ))}

              </tbody>

            </table>

          </div>

          {!peopleList.rows.length && (

            <p className="py-4 text-center text-sm text-muted-foreground">
              No matching personnel.
            </p>

          )}

        </section>


        {/* INTERNAL ASSIGNMENT HISTORY */}

        <section
          id="history"
          className="min-w-0 space-y-4 rounded-xl border bg-card p-4"
        >

          <h2 className="text-xl font-semibold">
            Internal Assignment History
          </h2>

          <RecordListTools model={historyList} />

          <div className="overflow-x-auto">

            <table className="w-full min-w-[750px] text-sm">

              <thead>

                <tr className="border-b text-left">

                  <th className="p-3">Asset</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Personnel</th>
                  <th className="p-3">Date & Time</th>
                  <th className="p-3">Remarks</th>

                </tr>

              </thead>

              <tbody>

                {historyList.rows.map(item => (

                  <tr
                    key={item.internal_assignment_id}
                    className="border-b align-top"
                  >

                    <td className="p-3">

                      <p className="font-medium">
                        {item.asset_name}
                      </p>

                      <p className="text-xs text-muted-foreground">
                        {item.asset_code}
                      </p>

                    </td>

                    <td className="p-3">
                      {item.action}
                    </td>

                    <td className="p-3">

                      {item.personnel_name ??
                        "Accountable Officer"}

                    </td>

                    <td className="whitespace-nowrap p-3">

                      {new Date(item.created_at)
                        .toLocaleString("en-PH", {
                          timeZone: "Asia/Manila"
                        })}

                    </td>

                    <td className="max-w-xs whitespace-pre-wrap break-words p-3">
                      {item.remarks ?? "N/A"}
                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

          {!historyList.rows.length && (

            <p className="py-4 text-center text-sm text-muted-foreground">
              No internal assignments recorded.
            </p>

          )}

        </section>

      </main>

    </div>

  );

}
