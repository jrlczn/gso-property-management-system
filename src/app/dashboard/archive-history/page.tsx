import { restoreRecord } from "./actions";
import { allRows, makeList, RecordListTools, type ListParams } from "@/components/record-list-tools";

import Link from "next/link";
import { Archive, FileText } from "lucide-react";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { RestoreButton } from "@/components/restore-button";

import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { formatDate } from "@/lib/format";

import {
  restoreMovement,
} from "@/app/dashboard/movements/actions";

export default async function ArchiveHistoryPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const listParams = await searchParams;
  // ADMIN-ONLY ACCESS
  await requireAdmin();

  const supabase = await createClient();

  const [
    { data: assignments, error: assignmentsError },
    { data: parRecords },
    { data: icsRecords },
  ] = await Promise.all([
    allRows(supabase
      .from("asset_assignments")
      .select(
        "*, assets(asset_code, asset_name), accountable_officers(first_name, last_name), offices(office_name)",
      )
      .not("archived_at", "is", null)
      .order("archived_at", { ascending: false }).order("assignment_id")),

    allRows(supabase
      .from("par_records")
      .select("par_id, par_no, assignment_id").order("par_id")),

    allRows(supabase
      .from("ics_records")
      .select("ics_id, ics_no, assignment_id").order("ics_id")),
  ]);

  if (assignmentsError) {
    return (
      <div className="p-6 text-sm text-destructive">
        Failed to load archived transactions:{" "}
        {assignmentsError.message}
      </div>
    );
  }

  const extraArchives = await Promise.all([
    allRows(supabase.from("assets").select("asset_id, asset_name, archived_at, archive_reason").not("archived_at", "is", null).order("asset_id")),
    allRows(supabase.from("categories").select("category_id, category_name, archived_at, archive_reason").not("archived_at", "is", null).order("category_id")),
    allRows(supabase.from("offices").select("office_id, office_name, archived_at, archive_reason").not("archived_at", "is", null).order("office_id")),
    allRows(supabase.from("accountable_officers").select("officer_id, first_name, last_name, archived_at, archive_reason").not("archived_at", "is", null).order("officer_id")),
    allRows(supabase.from("team_members").select("id, name, archived_at, archive_reason").not("archived_at", "is", null).order("id")),
    supabase.rpc("gso_archived_personnel"),
    allRows(supabase.from("disposal").select("disposal_id, disposal_method, archived_at, archive_reason").not("archived_at", "is", null).order("disposal_id")),
    allRows(supabase.from("alerts").select("alert_id, alert_message, archived_at, archive_reason").not("archived_at", "is", null).order("alert_id")),
  ]);
  const [a,c,o,f,t,p,d,al] = extraArchives;
  const extra = [
    ...(a.data ?? []).map(r => ({...r, id:r.asset_id, label:r.asset_name, table:"assets"})),
    ...(c.data ?? []).map(r => ({...r, id:r.category_id, label:r.category_name, table:"categories"})),
    ...(o.data ?? []).map(r => ({...r, id:r.office_id, label:r.office_name, table:"offices"})),
    ...(f.data ?? []).map(r => ({...r, id:r.officer_id, label:r.first_name+" "+r.last_name, table:"accountable_officers"})),
    ...(t.data ?? []).map(r => ({...r, label:r.name, table:"team_members"})),
    ...(p.data ?? []).map(r => ({...r, table:"gso_office_personnel"})),
    ...(d.data ?? []).map(r => ({...r,id:r.disposal_id,label:"Disposal #"+r.disposal_id+" · "+r.disposal_method,table:"disposal"})),
    ...(al.data ?? []).map(r => ({...r, id:r.alert_id,label:r.alert_message,table:"alerts"})),
  ];
  const extraList = makeList(extra, listParams, "extraArchive", ["label","table","archive_reason"], ["Module|table"], ["Archived date|archived_at","Name|label"]);
  // MAP DOCUMENT NUMBERS
  const docByAssignment = new Map<
    number,
    { docNo: string; href: string }
  >();

  parRecords?.forEach((r) => {
    if (r.assignment_id) {
      docByAssignment.set(r.assignment_id, {
        docNo: r.par_no,
        href: `/dashboard/records/par/${r.par_id}`,
      });
    }
  });

  icsRecords?.forEach((r) => {
    if (r.assignment_id) {
      docByAssignment.set(r.assignment_id, {
        docNo: r.ics_no,
        href: `/dashboard/records/ics/${r.ics_id}`,
      });
    }
  });

  const archiveList = makeList((assignments ?? []).map(r => ({...r, docNo: docByAssignment.get(r.assignment_id)?.docNo})), listParams, "archiveList", ["assets.asset_name","assets.asset_code","docNo","offices.office_name","accountable_officers.first_name","accountable_officers.last_name","status","remarks","assigned_date"], ["Status|status","Department|offices.office_name"], ["Archived date|archived_at","Assigned date|assigned_date","Asset name|assets.asset_name","Document number|docNo","Status|status"]);
  return (
    <div className="space-y-6">
      <Card><CardContent className="space-y-3 pt-5">
        <h2 className="font-semibold">Archived master records</h2>
        {extraArchives.some(r => r.error) && <p className="text-destructive">Some archive records could not be loaded.</p>}
        <RecordListTools model={extraList} />
        {!extraList.rows.length && <p className="text-sm text-muted-foreground">No archived master records.</p>}
        {extraList.rows.map(r => <div key={r.table+":"+r.id} className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm"><div><p className="font-medium">{r.label}</p><p>{r.table.replaceAll("_"," ")} · {r.archive_reason ?? "No reason recorded"}</p><p>{r.archived_at && formatDate(r.archived_at)}</p></div><RestoreButton action={restoreRecord.bind(null,r.table,r.id)} /></div>)}
      </CardContent></Card>


      {/* PAGE HEADER */}
      <div>
        <div className="flex items-center gap-2">
          <Archive className="h-6 w-6 text-muted-foreground" />

          <h1 className="text-2xl font-bold tracking-tight">
            Archive History
          </h1>
        </div>

        <p className="mt-1 text-sm text-muted-foreground">
          View and restore archived master records and movement transactions.
        </p>
      </div>

      {/* ARCHIVED RECORDS */}
      <Card>
        <CardContent>
          <div className="col-span-full min-w-0"><RecordListTools model={archiveList} /></div>

          {/* DESKTOP TABLE */}
          <div className="hidden min-w-0 overflow-x-auto lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Doc No.</TableHead>
                  <TableHead>Asset</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Officer</TableHead>
                  <TableHead>Transaction Date</TableHead>
                  <TableHead>Archived Date</TableHead>
                  <TableHead className="text-right">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {archiveList.rows.length > 0 ? (
                  archiveList.rows.map((row) => {
                    const doc = docByAssignment.get(
                      row.assignment_id
                    );
                    const archivedAt = (
                      row as typeof row & { archived_at: string | null }
                    ).archived_at;

                    return (
                      <TableRow key={row.assignment_id}>
                        <TableCell className="font-medium">
                          {doc ? (
                            <Link
                              href={doc.href}
                              className="inline-flex items-center gap-1 hover:underline"
                            >
                              <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                              {doc.docNo}
                            </Link>
                          ) : (
                            "—"
                          )}
                        </TableCell>

                        <TableCell>
                          <div className="font-medium">
                            {row.assets?.[0]?.asset_name ?? "—"}
                          </div>

                          <div className="text-xs text-muted-foreground">
                            {row.assets?.[0]?.asset_code}
                          </div>
                        </TableCell>

                        <TableCell>
                          <StatusBadge status={row.status} />
                        </TableCell>

                        <TableCell>
                          {row.offices?.office_name ?? "—"}
                        </TableCell>

                        <TableCell>
                          {row.accountable_officers
                            ? `${row.accountable_officers.first_name} ${row.accountable_officers.last_name}`
                            : "—"}
                        </TableCell>

                        <TableCell>
                          {formatDate(row.assigned_date)}
                        </TableCell>

                        <TableCell>
                          {archivedAt
                            ? formatDate(archivedAt)
                            : "—"}
                        </TableCell>

                        <TableCell className="text-right">
                          <RestoreButton
                            action={restoreMovement.bind(
                              null,
                              row.assignment_id
                            )}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No archived transactions found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* MOBILE CARDS */}
          <div className="space-y-3 lg:hidden">
            {archiveList.rows.length > 0 ? (
              archiveList.rows.map((row) => {
                const doc = docByAssignment.get(
                  row.assignment_id
                );
                const archivedAt = (
                  row as typeof row & { archived_at: string | null }
                ).archived_at;

                return (
                  <div
                    key={row.assignment_id}
                    className="rounded-lg border border-border/60 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium">
                          {row.assets?.[0]?.asset_name ?? "—"}
                        </div>

                        <div className="text-xs text-muted-foreground">
                          {row.assets?.[0]?.asset_code}
                        </div>
                      </div>

                      <StatusBadge status={row.status} />
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">

                      <div>
                        <p className="text-muted-foreground">
                          Doc No.
                        </p>

                        <p className="font-medium">
                          {doc ? (
                            <Link
                              href={doc.href}
                              className="inline-flex items-center gap-1 hover:underline"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              {doc.docNo}
                            </Link>
                          ) : (
                            "—"
                          )}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Department
                        </p>

                        <p className="font-medium">
                          {row.offices?.office_name ?? "—"}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Officer
                        </p>

                        <p className="font-medium">
                          {row.accountable_officers
                            ? `${row.accountable_officers.first_name} ${row.accountable_officers.last_name}`
                            : "—"}
                        </p>
                      </div>

                      <div>
                        <p className="text-muted-foreground">
                          Transaction Date
                        </p>

                        <p className="font-medium">
                          {formatDate(row.assigned_date)}
                        </p>
                      </div>

                      <div className="col-span-2">
                        <p className="text-muted-foreground">
                          Archived Date
                        </p>

                        <p className="font-medium">
                          {archivedAt
                            ? formatDate(archivedAt)
                            : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end border-t border-border/60 pt-3">
                      <RestoreButton
                        action={restoreMovement.bind(
                          null,
                          row.assignment_id
                        )}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No archived transactions found.
              </p>
            )}
          </div>

        </CardContent>
      </Card>
    </div>
  );
}
