import { allRows, makeList, RecordListTools, type ListParams } from "@/components/record-list-tools";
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
import { DisposalFormDialog } from "@/components/disposal-form-dialog";
import { ApproveDisposalButton } from "@/components/approve-disposal-button";
import { ArchiveButton } from "@/components/archive-button";
import { archiveRecord } from "@/app/dashboard/archive-history/actions";
import { RevertToPendingButton } from "@/components/revert-to-pending-button";
import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatCurrency } from "@/lib/format";

export default async function DisposalPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const listParams = await searchParams;
  const profile = await requireUser();
  const supabase = await createClient();

  const [{ data: rows }, { data: assets }] = await Promise.all([
    allRows(supabase
      .from("disposal")
      .select("*, assets(asset_code, asset_name)").is("archived_at", null)
      .order("disposal_date", { ascending: false }).order("disposal_id")),
    allRows(supabase
      .from("assets")
      .select("*").is("archived_at", null)
      .neq("status", "disposed")
      .order("asset_name").order("asset_id")),
  ]);

  const isAdmin = profile.role === "admin";

  const disposalList = makeList(rows, listParams, "disposalList", ["assets.asset_name","assets.asset_code","status","disposal_method","disposal_date","remarks","approved_by"], ["Status|status","Method|disposal_method"], ["Disposal date|disposal_date","Asset name|assets.asset_name","Appraisal value|appraisal_value"]);
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Disposal & Write-off
          </h1>
          <p className="text-sm text-muted-foreground">
            Manage condemned and disposed government assets
          </p>
        </div>
        <DisposalFormDialog assets={assets ?? []} />
      </div>

      <Card>
        <CardContent>
          <div className="col-span-full min-w-0"><RecordListTools model={disposalList} /></div>
          <div className="hidden min-w-0 overflow-x-auto lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Appraisal Value</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Inspection Date</TableHead>
                  <TableHead>Approved By</TableHead>
                  <TableHead>Status</TableHead>
                  {isAdmin && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {disposalList.rows.length > 0 ? (
                  disposalList.rows.map((row) => (
                    <TableRow key={row.disposal_id}>
                      <TableCell>
                        <div className="font-medium">
                          {row.assets?.asset_name ?? "—"}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {row.assets?.asset_code}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-48 truncate text-muted-foreground">
                        {row.remarks ?? "—"}
                      </TableCell>
                      <TableCell>{formatCurrency(row.appraisal_value)}</TableCell>
                      <TableCell>{row.disposal_method}</TableCell>
                      <TableCell>{formatDate(row.inspection_date)}</TableCell>
                      <TableCell>{row.approved_by ?? "—"}</TableCell>
                      <TableCell>
                        <StatusBadge status={row.status} />
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right space-x-1">
                          {row.status === "pending" && (
                            <ApproveDisposalButton disposalId={row.disposal_id} />
                          )}
                          {row.status === "approved" && (
                            <RevertToPendingButton disposalId={row.disposal_id} />
                          )}
                          {row.status === "pending" && <><DisposalFormDialog assets={[]} record={row} /><ArchiveButton action={archiveRecord.bind(null,"disposal",row.disposal_id)} confirmMessage="Archive this pending disposal and restore the asset to its previous status?" showLabel /></>}
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={isAdmin ? 8 : 7}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No disposal records yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 lg:hidden">
            {disposalList.rows.length > 0 ? (
              disposalList.rows.map((row) => (
                <div
                  key={row.disposal_id}
                  className="rounded-lg border border-border/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium">
                        {row.assets?.asset_name ?? "—"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {row.assets?.asset_code}
                      </div>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">Appraisal Value</p>
                      <p className="font-medium">
                        {formatCurrency(row.appraisal_value)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Method</p>
                      <p className="font-medium">{row.disposal_method}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Inspection Date</p>
                      <p className="font-medium">
                        {formatDate(row.inspection_date)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Approved By</p>
                      <p className="font-medium">{row.approved_by ?? "—"}</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Reason</p>
                      <p className="font-medium">{row.remarks ?? "—"}</p>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="mt-3 flex flex-wrap justify-end gap-1 border-t border-border/60 pt-2">
                      {row.status === "pending" && (
                        <ApproveDisposalButton disposalId={row.disposal_id} />
                      )}
                      {row.status === "approved" && (
                        <RevertToPendingButton disposalId={row.disposal_id} />
                      )}
                      {row.status === "pending" && <><DisposalFormDialog assets={[]} record={row} /><ArchiveButton action={archiveRecord.bind(null,"disposal",row.disposal_id)} confirmMessage="Archive this pending disposal and restore the asset to its previous status?" showLabel /></>}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No disposal records yet.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
