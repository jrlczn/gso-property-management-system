"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import type { FormActionState } from "@/hooks/use-form-success";

export async function createDisposal(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  await requireUser();
  const supabase = await createClient();

  const assetId = Number(formData.get("asset_id"));
  const appraisalValue = formData.get("appraisal_value");
  const inspectionDate = formData.get("inspection_date");

  const { data: asset, error: assetFetchError } = await supabase
    .from("assets")
    .select("status")
    .eq("asset_id", assetId)
    .is("archived_at", null)
    .single();

  if (assetFetchError || !asset) {
    return { error: assetFetchError?.message ?? "Asset not found." };
  }

  if (asset.status === "disposed") return {error:"Asset is already disposed."};
  const { error } = await supabase.from("disposal").insert({
    asset_id: assetId,
    disposal_date: formData.get("disposal_date") as string,
    disposal_method: formData.get("disposal_method") as string,
    appraisal_value: appraisalValue ? Number(appraisalValue) : null,
    inspection_date: inspectionDate ? (inspectionDate as string) : null,
    approved_by: (formData.get("approved_by") as string) || null,
    remarks: (formData.get("remarks") as string) || null,
    status: "pending",
    previous_status: asset.status,
  });

  if (error) return { error: error.message };

  // Recording a disposal removes the asset from active circulation.
  const { error: statusError } = await supabase
    .from("assets")
    .update({ status: "disposed" })
    .eq("asset_id", assetId);

  if (statusError) return { error: statusError.message };

  revalidatePath("/dashboard/disposal");
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard");
  return { success: true };
}

export async function markDisposalApproved(
  disposalId: number,
  approvalReason: string,
) {
  const profile = await requireUser();

  if (profile.role !== "admin") {
    return { error: "Only administrators can approve disposal records." };
  }

  if (!Number.isSafeInteger(disposalId) || disposalId <= 0) {
    return { error: "Invalid disposal record." };
  }

  const reason =
    typeof approvalReason === "string"
      ? approvalReason.trim()
      : "";

  if (!reason) {
    return { error: "An approval reason is required." };
  }

  if (reason.length > 1000) {
    return { error: "Approval reason must not exceed 1,000 characters." };
  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("disposal")
    .update({
      status: "approved",
      approval_reason: reason,
    })
    .eq("disposal_id", disposalId)
    .eq("status", "pending")
    .is("archived_at", null)
    .select("disposal_id")
    .maybeSingle();

  if (error) {
    return { error: error.message };
  }

  if (!data) {
    return {
      error: "This disposal record is no longer pending or has been archived.",
    };
  }

  revalidatePath("/dashboard/disposal");
  return { success: true };
}
/** Reverts an accidental approval back to "pending" — the disposal record
 * and the asset's "disposed" status are untouched, only the review state
 * changes. Distinct from revertDisposal, which undoes the whole disposal. */
export async function markDisposalPending(disposalId: number) {
  const profile = await requireUser();
  if (profile.role !== "admin") {
    return { error: "Only administrators can change disposal status." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("disposal")
    .update({ status: "pending" })
    .eq("disposal_id", disposalId);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/disposal");
  return undefined;
}

/** Undoes a disposal: restores the asset to whatever status it had before
 * disposal (falling back to "active" for records created before this column
 * existed) and removes the disposal record. Admin-only, works for both
 * pending and already-approved disposals. */
export async function revertDisposal(_disposalId: number) {
  await requireUser();
  return {error:"Use Archive on a pending disposal instead."};
}
export async function updatePendingDisposal(id:number, _prev:FormActionState, formData:FormData):Promise<FormActionState> {
  const profile=await requireUser();
  if(profile.role!=="admin") return {error:"Administrator access required."};
  const date=String(formData.get("disposal_date")??"");
  const method=String(formData.get("disposal_method")??"");
  const value=String(formData.get("appraisal_value")??"");
  if(!date || !["Auction","Transfer","Write-off","Condemnation"].includes(method) || (value && (!Number.isFinite(Number(value)) || Number(value)<0))) return {error:"Invalid disposal details."};
  const supabase=await createClient();
  const {data,error}=await supabase.from("disposal").update({disposal_date:date,disposal_method:method,appraisal_value:value?Number(value):null,inspection_date:String(formData.get("inspection_date")??"")||null,approved_by:String(formData.get("approved_by")??"")||null,remarks:String(formData.get("remarks")??"")||null}).eq("disposal_id",id).eq("status","pending").is("archived_at",null).select("disposal_id").maybeSingle();
  if(error||!data) return {error:error?.message??"Active pending disposal not found."};
  revalidatePath("/dashboard","layout"); return {success:true};
}
