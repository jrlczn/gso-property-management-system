import { requireUser as getAlertsProfile } from "@/lib/supabase/auth";
import { allRows, makeList, RecordListTools, type ListParams } from "@/components/record-list-tools";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { StatCard } from "@/components/stat-card";
import { SendNotificationsButton } from "@/components/send-notifications-button";
import { createClient } from "@/lib/supabase/server";
import { formatDate, daysUntil, daysSince } from "@/lib/format";
import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";

export default async function ExpiryPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const listParams = await searchParams;
  const canManageAlerts =
    (await getAlertsProfile()).role === "admin";

  const supabase = await createClient();

  const { data: assets } = await allRows(supabase
    .from("assets")
    .select("*, categories(category_name)").is("archived_at", null)
    .neq("status", "disposed")
    .order("expiration_date", { ascending: true, nullsFirst: false }).order("asset_id"));

  const { data: offices } = await allRows(supabase
    .from("offices")
    .select("office_id, office_name").order("office_id"));
  const officeNames = new Map(
    (offices ?? []).map((office) => [office.office_id, office.office_name]),
  );

  const rows = (assets ?? []).map((asset) => {
    const remaining = daysUntil(asset.expiration_date);
    const acquired = new Date(asset.acquisition_date).getTime();
    const expires = asset.expiration_date
      ? new Date(asset.expiration_date).getTime()
      : null;
    const totalDays = expires ? (expires - acquired) / 86_400_000 : null;
    const elapsedDays = daysSince(asset.acquisition_date);
    const lifeConsumed =
      totalDays && totalDays > 0
        ? Math.min(100, Math.max(0, Math.round((elapsedDays / totalDays) * 100)))
        : null;

    let bucket: "expired" | "critical" | "warning" | "good" = "good";
    if (remaining !== null) {
      if (remaining < 0) bucket = "expired";
      else if (remaining <= 30) bucket = "critical";
      else if (remaining <= 90) bucket = "warning";
    }

    const officeName = asset.assigned_office_id
      ? officeNames.get(asset.assigned_office_id) ?? "—"
      : "—";

    return { asset, remaining, lifeConsumed, bucket, officeName };
  });

  const counts = {
    expired: rows.filter((r) => r.bucket === "expired").length,
    critical: rows.filter((r) => r.bucket === "critical").length,
    warning: rows.filter((r) => r.bucket === "warning").length,
    good: rows.filter((r) => r.bucket === "good").length,
  };

  const expiryList = makeList(rows, listParams, "expiryList", ["asset.asset_name","asset.asset_code","officeName","bucket","asset.expiration_date"], ["Lifecycle status|bucket","Department|officeName"], ["Expiry date|asset.expiration_date","Asset name|asset.asset_name","Days remaining|remaining","Life consumed|lifeConsumed"]);
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Expiry & Lifecycle Tracker
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitor warranty, useful life, and service schedules
          </p>
        </div>
        {canManageAlerts && <SendNotificationsButton />}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Expired"
          value={counts.expired}
          hint="Needs disposal action"
          icon={XCircle}
        />
        <StatCard
          label="Expiring ≤ 30 days"
          value={counts.critical}
          hint="Urgent renewal"
          icon={AlertTriangle}
        />
        <StatCard
          label="Expiring ≤ 90 days"
          value={counts.warning}
          hint="Plan ahead"
          icon={Clock}
        />
        <StatCard
          label="Serviceable"
          value={counts.good}
          hint="No action needed"
          icon={CheckCircle2}
        />
      </div>

      <Card>
        <CardContent>
          <div className="col-span-full min-w-0"><RecordListTools model={expiryList} /></div>
          <div className="hidden min-w-0 overflow-x-auto lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Dept / Location</TableHead>
                  <TableHead>Acquisition</TableHead>
                  <TableHead>Useful Life</TableHead>
                  <TableHead>Expiry Date</TableHead>
                  <TableHead>Days Remaining</TableHead>
                  <TableHead>Life Consumed</TableHead>
                  <TableHead>Warranty Expiry</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expiryList.rows.length > 0 ? (
                  expiryList.rows.map(({ asset, remaining, lifeConsumed, bucket, officeName }) => (
                    <TableRow key={asset.asset_id}>
                      <TableCell>
                        <Link
                          href={`/dashboard/assets/${asset.asset_id}`}
                          className="font-medium hover:underline"
                        >
                          {asset.asset_name}
                        </Link>
                        <div className="text-xs text-muted-foreground">
                          {asset.asset_code}
                        </div>
                      </TableCell>
                      <TableCell>{officeName}</TableCell>
                      <TableCell>{formatDate(asset.acquisition_date)}</TableCell>
                      <TableCell>{asset.useful_life_years} yrs</TableCell>
                      <TableCell>{formatDate(asset.expiration_date)}</TableCell>
                      <TableCell>
                        {remaining === null ? (
                          "—"
                        ) : (
                          <span
                            className={
                              bucket === "expired"
                                ? "font-medium text-rose-600 dark:text-rose-400"
                                : bucket === "critical"
                                  ? "font-medium text-amber-600 dark:text-amber-400"
                                  : ""
                            }
                          >
                            {remaining < 0
                              ? `Expired ${Math.abs(remaining)}d ago`
                              : `${remaining} days`}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {lifeConsumed !== null ? (
                          <div className="flex items-center gap-2">
                            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                              <div
                                className={
                                  "h-full rounded-full " +
                                  (lifeConsumed >= 100
                                    ? "bg-rose-500"
                                    : lifeConsumed >= 75
                                      ? "bg-amber-500"
                                      : "bg-emerald-500")
                                }
                                style={{ width: `${lifeConsumed}%` }}
                              />
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {lifeConsumed}%
                            </span>
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>{formatDate(asset.warranty_expiry)}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No assets to track yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 lg:hidden">
            {expiryList.rows.length > 0 ? (
              expiryList.rows.map(({ asset, remaining, lifeConsumed, bucket, officeName }) => (
                <div
                  key={asset.asset_id}
                  className="rounded-lg border border-border/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/assets/${asset.asset_id}`}
                        className="font-medium hover:underline"
                      >
                        {asset.asset_name}
                      </Link>
                      <div className="text-xs text-muted-foreground">
                        {asset.asset_code}
                      </div>
                    </div>
                    {remaining !== null && (
                      <span
                        className={
                          bucket === "expired"
                            ? "text-xs font-medium text-rose-600 dark:text-rose-400"
                            : bucket === "critical"
                              ? "text-xs font-medium text-amber-600 dark:text-amber-400"
                              : "text-xs text-muted-foreground"
                        }
                      >
                        {remaining < 0
                          ? `Expired ${Math.abs(remaining)}d ago`
                          : `${remaining} days`}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">Dept / Location</p>
                      <p className="font-medium">
                        {officeName}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Useful Life</p>
                      <p className="font-medium">{asset.useful_life_years} yrs</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Acquisition</p>
                      <p className="font-medium">
                        {formatDate(asset.acquisition_date)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Expiry Date</p>
                      <p className="font-medium">
                        {formatDate(asset.expiration_date)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Warranty Expiry</p>
                      <p className="font-medium">
                        {formatDate(asset.warranty_expiry)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Life Consumed</p>
                      {lifeConsumed !== null ? (
                        <div className="mt-1 flex items-center gap-2">
                          <div className="h-1.5 w-14 overflow-hidden rounded-full bg-muted">
                            <div
                              className={
                                "h-full rounded-full " +
                                (lifeConsumed >= 100
                                  ? "bg-rose-500"
                                  : lifeConsumed >= 75
                                    ? "bg-amber-500"
                                    : "bg-emerald-500")
                              }
                              style={{ width: `${lifeConsumed}%` }}
                            />
                          </div>
                          <span className="text-muted-foreground">
                            {lifeConsumed}%
                          </span>
                        </div>
                      ) : (
                        <p className="font-medium">—</p>
                      )}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No assets to track yet.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
