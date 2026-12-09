
"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasDuoApproval } from "@/lib/duo-pilot";
import {
  duoAdminConfigured,
  provisionDuoUser
} from "@/lib/duo-admin";

const PAGE = "/dashboard/duo-enrollment";

export async function enrollUser(formData: FormData) {

  const administrator = await requireAdmin();

  if (!(await hasDuoApproval())) {
    redirect(PAGE + "?result=unverified");
  }

  if (!duoAdminConfigured()) {
    redirect(PAGE + "?result=config");
  }

  const id = String(formData.get("user_id") ?? "");

  if (
    !/^[a-f0-9-]{36}$/i.test(id) ||
    id === administrator.id ||
    formData.get("confirmed") !== "yes"
  ) {
    redirect(PAGE + "?result=invalid");
  }

  const supabase = await createClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, status")
    .eq("id", id)
    .single();

  if (
    !profile ||
    profile.status !== "active" ||
    !["admin", "staff", "accountable_officer"]
      .includes(profile.role)
  ) {
    redirect(PAGE + "?result=invalid");
  }

  const admin = createAdminClient();

  const { data, error } =
    await admin.auth.admin.getUserById(id);

  const user = data?.user;

  if (
    error ||
    !user?.email ||
    user.email.toLowerCase() !== profile.email?.toLowerCase()
  ) {
    redirect(PAGE + "?result=invalid");
  }

  const previous = Number(
    user.app_metadata?.gso_duo_enrollment_sent_at ?? 0
  );

  if (Date.now() - previous < 300000) {
    redirect(PAGE + "?result=wait");
  }

  let result = "failed";

  try {

    const enrollment = await provisionDuoUser(
      id,
      user.email.trim().toLowerCase(),
      (profile.full_name?.trim() || user.email)
    );

    if (
      user.app_metadata?.gso_duo_user_id &&
      user.app_metadata.gso_duo_user_id !== enrollment.duoUserId
    ) {
      throw Error("Duo identity mismatch.");
    }

    const { error: saveError } =
      await admin.auth.admin.updateUserById(id, {
        app_metadata: {
          gso_duo_required: true,
          gso_duo_user_id: enrollment.duoUserId,
          gso_duo_enrollment_sent_at: Date.now()
        }
      });

    if (saveError) {
      result = "partial";
    } else {
      result = enrollment.emailSent ? "sent" : "enabled";
    }

  } catch (error) {

    const allowedMessages = [
      "Invalid Admin API configuration.",
      "Invalid Duo Group ID.",
      "Duo email is already associated with another identity.",
      "Existing Duo identity requires manual administrator review.",
      "Existing authentication device requires administrator review.",
      "Duo identity mismatch.",
      "Duo Admin API request failed."
    ];

    const message =
      error instanceof Error ? error.message : "";

    console.error("[DUO ENROLLMENT FAILED]", {
      reason: allowedMessages.includes(message)
        ? message
        : "Unexpected API or network error."
    });

  }

  redirect(PAGE + "?result=" + result);
}
