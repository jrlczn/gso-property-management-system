
"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import type { TablesInsert } from "@/lib/supabase/database.types";
import type { FormActionState } from "@/hooks/use-form-success";

function parseOfficerForm(
  formData: FormData,
): TablesInsert<"accountable_officers"> {
  const str = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" && value.length > 0
      ? value
      : null;
  };

  const officeId = formData.get("office_id");

  return {
    employee_no: str("employee_no"),
    first_name: formData.get("first_name") as string,
    last_name: formData.get("last_name") as string,
    position: str("position"),
    office_id: officeId ? Number(officeId) : null,
    contact_no: str("contact_no"),
    email: str("email"),
    photo_url: str("photo_url"),
    status: (formData.get("status") as string) || "active",
  };
}

// CREATE OFFICER - ADMIN ONLY
export async function createOfficer(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const profile = await requireUser();

  if (profile.role !== "admin") {
    return {
      error: "Only administrators can add accountable officers.",
    };
  }

  const parsed = parseOfficerForm(formData);

  if (!parsed.photo_url) {
    return {
      error: "A photo is required so the office can identify the custodian on sight.",
    };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("accountable_officers")
    .insert(parsed);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/officers");
  return { success: true };
}

// UPDATE OFFICER - ADMIN ONLY
export async function updateOfficer(
  officerId: number,
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  const profile = await requireUser();

  if (profile.role !== "admin") {
    return {
      error: "Only administrators can edit accountable officers.",
    };
  }

  const parsed = parseOfficerForm(formData);

  if (!parsed.photo_url) {
    return {
      error: "A photo is required so the office can identify the custodian on sight.",
    };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("accountable_officers")
    .update(parsed)
    .eq("officer_id", officerId);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/officers");
  return { success: true };
}

// DELETE OFFICER - ADMIN ONLY
export async function archiveOfficer(officerId: number, reason: string) {
  const { archiveRecord } = await import("@/app/dashboard/archive-history/actions");
  return archiveRecord("accountable_officers", officerId, reason);
}

