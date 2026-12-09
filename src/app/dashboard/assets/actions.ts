"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { blockedMessage, deleteErrorMessage } from "@/lib/delete-messages";
import type { TablesInsert } from "@/lib/supabase/database.types";
import type { FormActionState } from "@/hooks/use-form-success";

export type AssetFormState = FormActionState;


function validAssetCondition(formData: FormData) {

  return [
    "Brand New",
    "Good",
    "Fair",
    "Poor",
    "Needs Repair",
    "Unserviceable"
  ].includes(
    String(formData.get("asset_condition") ?? "")
  );

}

function parseAssetForm(formData: FormData): TablesInsert<"assets"> {
  const num = (key: string) => {
    const value = formData.get(key);
    return value ? Number(value) : null;
  };
  const str = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" && value.length > 0 ? value : null;
  };

  return {
    asset_code: formData.get("asset_code") as string,
    asset_name: formData.get("asset_name") as string,
    category_id: num("category_id"),
    description: str("description"),
    brand: str("brand"),
    model: str("model"),
    serial_number: str("serial_number"),
    acquisition_date: formData.get("acquisition_date") as string,
    acquisition_cost: num("acquisition_cost") ?? 0,
    useful_life_years: num("useful_life_years") ?? 1,
    expiration_date: str("expiration_date"),
    warranty_expiry: str("warranty_expiry"),
    next_service_date: str("next_service_date"),
    expiry_alert_days_before: num("expiry_alert_days_before") ?? 30,
    warranty_alert_days_before: num("warranty_alert_days_before") ?? 30,
    maintenance_alert_days_before: num("maintenance_alert_days_before") ?? 30,
    assigned_office_id: num("assigned_office_id"),
    remarks: str("remarks"),
    asset_condition: str("asset_condition"),
    photo_path: str("photo_path"),
  };
}

function validAcquisition(
  date: string,
  costText: string
) {

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const d = new Date(date + "T00:00:00Z");

  return (
    Number.isFinite(d.getTime()) &&
    d.toISOString().slice(0, 10) === date &&
    /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(costText) &&
    Number.isFinite(Number(costText)) &&
    Number(costText) >= 0
  );
}

export async function previewAssetCode(
  date: string,
  cost: string
): Promise<{ code: string } | { error: string }> {

  await requireUser();

  if (!validAcquisition(date, cost)) {
    return { error: "Invalid acquisition details." };
  }

  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "gso_preview_asset_code",
    {
      p_date: date,
      p_cost: Number(cost),
    }
  );

  if (error || !data) {
    return { error: "Asset code preview unavailable." };
  }

  return { code: data };
}

export async function createAsset(
  _prevState: AssetFormState,
  formData: FormData,
): Promise<AssetFormState> {
  await requireUser();
  if (!validAssetCondition(formData)) {

    return {
      error: "Please select a valid asset condition."
    };

  }

  const supabase = await createClient();

  const date = String(
    formData.get("acquisition_date") ?? ""
  );

  const cost = String(
    formData.get("acquisition_cost") ?? ""
  );

  if (!validAcquisition(date, cost)) {
    return {
      error: "Enter a valid acquisition date and cost (up to 2 decimal places)."
    };
  }

  const check = await supabase.rpc(
    "gso_preview_asset_code",
    {
      p_date: date,
      p_cost: Number(cost)
    }
  );

  if (check.error || !check.data) {
    return {
      error: "Asset code generator unavailable. Check the database setup."
    };
  }

  const { error } = await supabase
    .from("assets")
    .insert({
      ...parseAssetForm(formData),
      asset_code: "",
    });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard");
  return { success: true };
}


export async function updateAsset(
  assetId: number,
  _prevState: AssetFormState,
  formData: FormData,
): Promise<AssetFormState> {
  const profile = await requireUser();
  if (!validAssetCondition(formData)) {

    return {
      error: "Please select a valid asset condition."
    };

  }

  const supabase = await createClient();

  const { asset_code, ...editable } =
    parseAssetForm(formData);

  void asset_code;

  const { error } = await supabase
    .from("assets")
    .update({
      ...editable,

      // EDIT TRACKING
      updated_by: profile.id,
      updated_by_name:
        profile.full_name?.trim() ||
        profile.email ||
        "Unknown user",
      updated_by_role: profile.role,
      updated_at: new Date().toISOString(),
    })
    .eq("asset_id", assetId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard");
  return { success: true };
}


export async function deleteAsset(assetId: number) {
  const profile = await requireUser();
  if (profile.role !== "admin") {
    return { error: "Only administrators can delete assets." };
  }

  const supabase = await createClient();

  const { data: asset } = await supabase
    .from("assets")
    .select("asset_code, asset_name")
    .eq("asset_id", assetId)
    .maybeSingle();
  const label = asset ? `${asset.asset_code} - ${asset.asset_name}` : "This asset";
  const advice =
    "An asset with history must stay on record. To take it out of service, use Disposal instead of deleting it.";

  const [movements, par, ics, disposals, maintenance] = await Promise.all([
    supabase
      .from("asset_assignments")
      .select("*", { count: "exact", head: true })
      .eq("asset_id", assetId),
    supabase
      .from("par_records")
      .select("*", { count: "exact", head: true })
      .eq("asset_id", assetId),
    supabase
      .from("ics_records")
      .select("*", { count: "exact", head: true })
      .eq("asset_id", assetId),
    supabase
      .from("disposal")
      .select("*", { count: "exact", head: true })
      .eq("asset_id", assetId),
    supabase
      .from("maintenance")
      .select("*", { count: "exact", head: true })
      .eq("asset_id", assetId),
  ]);

  const blocked = blockedMessage(
    label,
    [
      {
        count: movements.count,
        singular: "movement record",
        plural: "movement records",
      },
      { count: par.count, singular: "PAR record", plural: "PAR records" },
      { count: ics.count, singular: "ICS record", plural: "ICS records" },
      {
        count: disposals.count,
        singular: "disposal record",
        plural: "disposal records",
      },
      {
        count: maintenance.count,
        singular: "maintenance record",
        plural: "maintenance records",
      },
    ],
    advice,
  );
  if (blocked) return { error: blocked };

  // Alerts are automatic notices (such as expiry reminders) that belong to
  // the asset and cannot be removed from the Alerts page, so they are cleared
  // together with the asset instead of blocking the delete.
  const { error: alertsError } = await supabase
    .from("alerts")
    .delete()
    .eq("asset_id", assetId);
  if (alertsError) {
    return { error: deleteErrorMessage(alertsError, label, advice) };
  }

  const { error } = await supabase.from("assets").delete().eq("asset_id", assetId);

  if (error) {
    return { error: deleteErrorMessage(error, label, advice) };
  }

  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard");
  return undefined;
}
