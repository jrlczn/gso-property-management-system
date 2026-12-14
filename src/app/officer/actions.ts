"use server";

import { revalidatePath } from "next/cache";
import { requireOfficer } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

function text(data: FormData, name: string) {
  return String(data.get(name) ?? "").trim();
}

function positiveId(value: number) {
  return Number.isSafeInteger(value) && value > 0;
}

export async function addOfficePersonnel(
  formData: FormData
) {

  await requireOfficer();

  const name = text(formData, "full_name");
  const employeeNo = text(formData, "employee_no");
  const position = text(formData, "position");

  if (name.length < 2 || name.length > 150) {
    return {
      error: "Enter a valid full name."
    };
  }

  const supabase = await createClient();

  const { error } = await supabase.rpc(
    "gso_ao_add_personnel",
    {
      p_name: name,
      p_employee_no: employeeNo,
      p_position: position
    }
  );

  if (error) {

    return {
      error: error.code === "23505"
        ? "This employee number already exists in your office."
        : error.message
    };

  }

  revalidatePath("/officer");

  return { success: true };

}


export async function assignOfficeAsset(
  formData: FormData
) {

  await requireOfficer();

  const assetId = Number(
    text(formData, "asset_id")
  );

  const assignmentId = Number(
    text(formData, "assignment_id")
  );

  const person = text(formData, "personnel_id");

  const personnelId =
    person ? Number(person) : null;

  const remarks = text(formData, "remarks");

  if (
    !positiveId(assetId) ||
    !positiveId(assignmentId) ||
    (
      personnelId !== null &&
      !positiveId(personnelId)
    )
  ) {
    return {
      error: "Invalid asset or personnel selection."
    };
  }

  const supabase = await createClient();

  const { error } = await supabase.rpc(
    "gso_ao_assign",
    {
      p_asset_id: assetId,
      p_assignment_id: assignmentId,
      p_personnel_id: personnelId,
      p_remarks: remarks
    }
  );

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/officer");
  revalidatePath("/dashboard/audit-logs");

  return { success: true };

}

export async function editOfficePersonnel(id: number, formData: FormData) {
  await requireOfficer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("gso_edit_personnel", {p_id:id,p_name:text(formData,"full_name"),p_employee_no:text(formData,"employee_no"),p_position:text(formData,"position")});
  if (error) return {error:error.message};
  revalidatePath("/officer"); revalidatePath("/dashboard/audit-logs"); return {success:true};
}
export async function archiveOfficePersonnel(id: number, reason: string) {
  await requireOfficer();
  const supabase = await createClient();
  const { error } = await supabase.rpc("gso_set_archive", {p_table:"gso_office_personnel",p_id:id,p_archive:true,p_reason:reason});
  if (error) return {error:error.message};
  revalidatePath("/officer"); revalidatePath("/dashboard/audit-logs"); return {success:true};
}
