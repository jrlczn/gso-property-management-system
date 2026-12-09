import Link from "next/link";

import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/button";

import {
  QrIssuanceControl
} from "@/components/qr-issuance-control";

import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AssetStickerPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {

  await requireUser();

  const { id } = await params;
  const assetId = Number(id);

  if (
    !Number.isSafeInteger(assetId) ||
    assetId <= 0
  ) {
    notFound();
  }

  const supabase = await createClient();

  const [
    { data: asset },
    { data: latestAssignment },
    {
      data: history,
      count,
      error: historyError
    }
  ] = await Promise.all([

    supabase
      .from("assets")
      .select("asset_code, asset_name, description, brand, model, serial_number, categories(category_name)")
      .eq("asset_id", assetId)
      .single(),

    supabase
      .from("asset_assignments")
      .select(
        "status, accountable_officers(first_name, last_name), offices(office_name)"
      )
      .eq("asset_id", assetId)
      .order("assigned_date", {
        ascending: false
      })
      .limit(1)
      .maybeSingle(),

    supabase
      .from("gso_asset_qr_issuances")
      .select(
        "copy_no, reason, issued_by_name, issued_by_role, issued_at",
        { count: "exact" }
      )
      .eq("asset_id", assetId)
      .order("copy_no", {
        ascending: false
      })
      .limit(20)

  ]);

  if (!asset) notFound();

  return (

    <div className="min-w-0 space-y-5">

      <Button
        asChild
        variant="ghost"
        size="sm"
        className="print:hidden"
      >

        <Link href={"/dashboard/assets/" + id}>

          <ArrowLeft className="h-4 w-4" />
          Back to Asset

        </Link>

      </Button>

      <div className="space-y-1 print:hidden">

        <h1 className="text-2xl font-bold tracking-tight">
          Asset QR Sticker
        </h1>

        <p className="text-sm text-muted-foreground">

          Generate one official QR sticker or
          record a justified replacement.

        </p>

        {latestAssignment &&
         latestAssignment.status !== "returned" && (

          <p className="text-sm text-emerald-700 dark:text-emerald-400">

            Assigned to{" "}

            {latestAssignment.accountable_officers
              ? latestAssignment.accountable_officers.first_name +
                " " +
                latestAssignment.accountable_officers.last_name
              : "an officer"}

            {latestAssignment.offices
              ? ", " +
                latestAssignment.offices.office_name
              : ""}

          </p>

        )}

      </div>

      {historyError || count === null ? (

        <p
          role="alert"
          className="rounded-md border border-destructive/40 p-4 text-sm text-destructive print:hidden"
        >

          Unable to load QR issuance history.
          Generation is disabled until the database
          connection is restored.

        </p>

      ) : (

        <QrIssuanceControl
          key={assetId}
          assetId={assetId}
          assetCode={asset.asset_code}
          assetName={asset.asset_name}
          details={{
            category: asset.categories?.category_name ?? null,
            description: asset.description,
            brand: asset.brand,
            model: asset.model,
            serialNumber: asset.serial_number
          }}
          total={count}
          history={history ?? []}
        />

      )}

    </div>

  );

}
