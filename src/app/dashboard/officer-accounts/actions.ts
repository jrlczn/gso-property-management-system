"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

export async function linkOfficerAccount(
  formData: FormData
) {

  await requireAdmin();

  const userId = String(
    formData.get("user_id") ?? ""
  );

  const officerId = Number(
    formData.get("officer_id")
  );

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId) ||
    !Number.isSafeInteger(officerId) ||
    officerId <= 0
  ) {
    return {
      error: "Select a valid login and accountable officer."
    };
  }

  const supabase = await createClient();

  const { error } = await supabase.rpc(
    "gso_ao_link",
    {
      p_user_id: userId,
      p_officer_id: officerId
    }
  );

  if (error) {

    return {
      error: error.code === "23505"
        ? "This officer already has a linked login."
        : error.message
    };

  }

  revalidatePath("/dashboard/officer-accounts");
  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/audit-logs");

  return { success: true };

}
