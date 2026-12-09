"use server";

import { redirect } from "next/navigation";
import { beginDuo } from "@/lib/duo-pilot";
import { duoRequired } from "@/lib/duo-pilot-session";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string } | undefined;

export async function login(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: "Invalid email or password." };
  }

  if (duoRequired(data.user?.email, data.user?.app_metadata)) {

    let destination = "/auth/duo/verify";

    try {

      destination = await beginDuo();

    } catch {

      // Do not grant dashboard access
      // when Duo is unavailable.

    }

    redirect(destination);

  }

  redirect("/dashboard");
}
