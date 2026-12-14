"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
export async function archiveRecord(table: string, id: number, reason: string) {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("gso_set_archive", { p_table: table, p_id: id, p_archive: true, p_reason: reason });
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout"); revalidatePath("/officer"); revalidatePath("/");
  return { success: true };
}
export async function restoreRecord(table: string, id: number) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("gso_set_archive", { p_table: table, p_id: id, p_archive: false });
  if (error) return { error: error.message };
  revalidatePath("/dashboard", "layout"); revalidatePath("/officer"); revalidatePath("/");
  return { success: true };
}
