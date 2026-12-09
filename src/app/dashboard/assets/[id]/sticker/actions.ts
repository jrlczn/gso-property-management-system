"use server";

import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { generateQrDataUrl } from "@/lib/qrcode";
import type { Database } from "@/lib/supabase/database.types";

export type QrIssue = Pick<
  Database["public"]["Tables"]["gso_asset_qr_issuances"]["Row"],
  "copy_no" |
  "reason" |
  "issued_by_name" |
  "issued_by_role" |
  "issued_at"
>;

export async function recordQrIssue(
  assetId: number,
  reason: string
): Promise<
  { error: string } |
  { qrDataUrl: string; issue: QrIssue }
> {

  const profile = await requireUser();

  if (!["admin", "staff"].includes(profile.role)) {
    return {
      error: "You are not authorized to generate QR stickers."
    };
  }

  if (
    !Number.isSafeInteger(assetId) ||
    assetId <= 0 ||
    typeof reason !== "string" ||
    reason.trim().length > 500
  ) {
    return {
      error: "Invalid QR issuance information."
    };
  }

  const supabase = await createClient();

  const { data: asset, error: assetError } =
    await supabase
      .from("assets")
      .select("asset_code")
      .eq("asset_id", assetId)
      .single();

  if (assetError || !asset) {
    return {
      error: "Selected asset was not found."
    };
  }

  if (!asset.asset_code.trim()) {
    return {
      error: "This asset has no property code."
    };
  }

  let qrDataUrl: string;

  try {

    qrDataUrl = await generateQrDataUrl(
      asset.asset_code
    );

  } catch {

    return {
      error: "Unable to generate QR image."
    };

  }

  // Database automatically checks the required reason.

  const { data, error } = await supabase
    .from("gso_asset_qr_issuances")
    .insert({
      asset_id: assetId,
      reason: reason.trim() || null
    })
    .select(
      "copy_no, reason, issued_by_name, issued_by_role, issued_at"
    )
    .single();

  if (error || !data) {

    console.error("QR ISSUANCE ERROR:", error);

    return {
      error: error?.message ??
        "Unable to record QR issuance."
    };

  }

  return {
    qrDataUrl,
    issue: data
  };

}
