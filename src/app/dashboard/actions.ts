"use server";

import { redirect } from "next/navigation";
import { clearDuoSession } from "@/lib/duo-pilot";
import { createClient } from "@/lib/supabase/server";

export async function logout() {
  const supabase = await createClient();
  await clearDuoSession();
  await supabase.auth.signOut();
  redirect("/login");
}
