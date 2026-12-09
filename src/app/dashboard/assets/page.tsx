import { allRows, makeList, RecordListTools, type ListParams } from "@/components/record-list-tools";
import Link from "next/link";
import { Pencil, QrCode } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AssetFormDialog } from "@/components/asset-form-dialog";
import { DeleteButton } from "@/components/delete-button";
import { StatusBadge } from "@/components/status-badge";
import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";
import { deleteAsset } from "./actions";
function getEditorLabel(
  name: string | null,
  role: string | null,
  userId: string | null,
) {
  if (!userId) return "Not edited yet";

  return `${name || "Unknown user"} (${role || "user"})`;
}

function formatEditedAt(value: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

export default async function AssetsPage({
  searchParams,
}: {
  searchParams: Promise<ListParams>;
}) {
  const listParams = await searchParams;
  const profile = await requireUser();
  const supabase = await createClient();

  const [{ data: categories }, { data: offices }] = await Promise.all([
    allRows(supabase.from("categories").select("*").order("category_name").order("category_id")),
    allRows(supabase.from("offices").select("*").order("office_name").order("office_id")),
  ]);

  const query = supabase
    .from("assets")
    .select("*, categories(category_name)")
    .order("created_at", { ascending: false });

  const { data: assets } = await allRows(query.order("asset_id"));
  const officeNames = new Map(
    (offices ?? []).map((item) => [item.office_id, item.office_name]),
  );

  const assetList = makeList((assets ?? []).map(r => ({...r, officeName: officeNames.get(r.assigned_office_id ?? -1) ?? "Unassigned"})), listParams, "assetList", ["asset_name","asset_code","categories.category_name","officeName","status","remarks"], ["Status|status","Category|categories.category_name","Department|officeName","Condition|asset_condition"], ["Asset name|asset_name","Property no.|asset_code","Acquisition date|acquisition_date","Acquisition cost|acquisition_cost"]);
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Property Asset Registry
          </h1>
          <p className="text-sm text-muted-foreground">
            View, search, and manage all registered assets
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard/assets/scan">
              <QrCode className="h-4 w-4" /> Scan to Verify
            </Link>
          </Button>
          <AssetFormDialog categories={categories ?? []} offices={offices ?? []} />
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div className="col-span-full min-w-0"><RecordListTools model={assetList} /></div>

          <div className="hidden min-w-0 overflow-x-auto lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Property No.</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Acquisition Date</TableHead>
                  <TableHead>Useful Life</TableHead>
                  <TableHead>Expiry / Warranty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Edited</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assetList.rows.length > 0 ? (
                  
assetList.rows.map((asset) => (
  <TableRow key={asset.asset_id}>
    <TableCell className="font-medium">
      <Link
        href={`/dashboard/assets/${asset.asset_id}`}
        className="hover:underline"
      >
        {asset.asset_code}
      </Link>
    </TableCell>

    <TableCell>

      <p>{asset.asset_name}</p>

      <p className="text-xs text-muted-foreground">
        Condition: {asset.asset_condition ?? "Not assessed"}
      </p>

    </TableCell>

    <TableCell>
      {asset.categories?.category_name ?? "—"}
    </TableCell>

    <TableCell>
      {asset.assigned_office_id == null
        ? "—"
        : officeNames.get(asset.assigned_office_id) ?? "—"}
    </TableCell>

    <TableCell>
      {formatDate(asset.acquisition_date)}
    </TableCell>

    <TableCell>
      {asset.useful_life_years} yrs
    </TableCell>

    <TableCell>
      {formatDate(asset.expiration_date)}
    </TableCell>

    <TableCell>
      <StatusBadge status={asset.status} />
    </TableCell>

    {/* LAST EDITED */}
    <TableCell>
      <div className="space-y-1 text-xs">
        <p className="font-medium">
          {getEditorLabel(
            asset.updated_by_name,
            asset.updated_by_role,
            asset.updated_by,
          )}
        </p>

        <p className="text-muted-foreground">
          {formatEditedAt(asset.updated_at)}
        </p>
      </div>
    </TableCell>

    {/* ACTIONS */}
    <TableCell className="text-right">
      <div className="flex flex-wrap justify-end gap-1">
        <Button
          asChild
          variant="ghost"
          size="icon-sm"
          title="Print sticker"
        >
          <Link
            href={`/dashboard/assets/${asset.asset_id}/sticker`}
          >
            <QrCode className="h-4 w-4" />
          </Link>
        </Button>

        

      <AssetFormDialog
        categories={categories ?? []}
        offices={offices ?? []}
        copyFrom={asset}
        trigger={
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Copy asset details"
          >
            Copy
          </Button>
        }
      />

      <AssetFormDialog
          categories={categories ?? []}
          offices={offices ?? []}
          asset={asset}
          trigger={
            <Button variant="ghost" size="icon-sm">
              <Pencil className="h-4 w-4" />
            </Button>
          }
        />

        {profile.role === "admin" && (
          <DeleteButton
            action={deleteAsset.bind(null, asset.asset_id)}
            confirmMessage={`Delete asset "${asset.asset_name}"? This cannot be undone.`}
          />
        )}
      </div>
    </TableCell>
  </TableRow>
))

                ) : (
                  <TableRow>
                    <TableCell
                      colSpan={10}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      No assets found. Add your first asset to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 lg:hidden">
            {assetList.rows.length > 0 ? (
              assetList.rows.map((asset) => (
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
                        {asset.asset_code}
                      </Link>
                      <p className="truncate text-sm text-muted-foreground">
                        {asset.asset_name}
                      </p>
                      <p className="text-xs text-muted-foreground">Condition: {asset.asset_condition ?? "Not assessed"}</p>
                    </div>
                    <StatusBadge status={asset.status} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                    <div>
                      <p className="text-muted-foreground">Category</p>
                      <p className="font-medium">
                        {asset.categories?.category_name ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Department</p>
                      <p className="font-medium">
                        {asset.assigned_office_id == null
                          ? "—"
                          : officeNames.get(asset.assigned_office_id) ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Acquisition Date</p>
                      <p className="font-medium">
                        {formatDate(asset.acquisition_date)}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Useful Life</p>
                      <p className="font-medium">{asset.useful_life_years} yrs</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-muted-foreground">Expiry / Warranty</p>
                      <p className="font-medium">
                        {formatDate(asset.expiration_date)}
                      </p>
                      <div className="col-span-2">
                      <p className="text-muted-foreground">
                        Last Edited
                      </p>

                      <p className="font-medium">
                        {getEditorLabel(
                          asset.updated_by_name,
                          asset.updated_by_role,
                          asset.updated_by,
                        )}
                      </p>

                      <p className="text-muted-foreground">
                        {formatEditedAt(asset.updated_at)}
                      </p>
                    </div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap justify-end gap-1 border-t border-border/60 pt-2">
                    <Button asChild variant="ghost" size="icon-sm" title="Print sticker">
                      <Link href={`/dashboard/assets/${asset.asset_id}/sticker`}>
                        <QrCode className="h-4 w-4" />
                      </Link>
                    </Button>
                    

      <AssetFormDialog
        categories={categories ?? []}
        offices={offices ?? []}
        copyFrom={asset}
        trigger={
          <Button
            type="button"
            variant="outline"
            size="sm"
            title="Copy asset details"
          >
            Copy
          </Button>
        }
      />

      <AssetFormDialog
                      categories={categories ?? []}
                      offices={offices ?? []}
                      asset={asset}
                      trigger={
                        <Button variant="ghost" size="icon-sm">
                          <Pencil className="h-4 w-4" />
                        </Button>
                      }
                    />
                    {profile.role === "admin" && (
                      <DeleteButton
                        action={deleteAsset.bind(null, asset.asset_id)}
                        confirmMessage={`Delete asset "${asset.asset_name}"? This cannot be undone.`}
                      />
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No assets found. Add your first asset to get started.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
