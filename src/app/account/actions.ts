"use server";

import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { clearDuoSession } from "@/lib/duo-pilot";
import { getCurrentProfile } from "@/lib/supabase/auth";

export async function changeOwnPassword(
  formData: FormData
): Promise<{
    error?: string;
    success?: boolean;
    relogin?: boolean;
  }> {

  const profile = await getCurrentProfile(true);

  if (
    !profile ||
    profile.status !== "active" ||
    !["admin", "staff", "accountable_officer"].includes(profile.role)
  ) {
    return {
      error: "Please sign in using an active account."
    };
  }

  const current = String(
    formData.get("current_password") ?? ""
  );

  const password = String(
    formData.get("new_password") ?? ""
  );

  const confirm = String(
    formData.get("confirm_password") ?? ""
  );

  if (!current) {
    return {
      error: "Enter your current password."
    };
  }

  if (password.length < 12 || password.length > 72) {
    return {
      error: "Use a password between 12 and 72 characters."
    };
  }

  if (new TextEncoder().encode(password).length > 72) {
    return {
      error: "The password is too long."
    };
  }

  if (password !== confirm) {
    return {
      error: "New passwords do not match."
    };
  }

  if (password === current) {
    return {
      error: "Choose a different password."
    };
  }

  const supabase = await createClient();

  const {
    data: { user },
    error: userError
  } = await supabase.auth.getUser();

  if (
    userError ||
    !user ||
    user.id !== profile.id
  ) {

    return {
      error: "Unable to verify your account. Please sign in again."
    };

  }

  const required =
    user.app_metadata?.gso_must_change_password === true;

  if (
    required &&
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {

    return {
      error: "Account security configuration is unavailable. Contact the administrator."
    };

  }

  console.log("[PASSWORD] Starting password update.");

  const { error } = await supabase.auth.updateUser({
    password,
    current_password: current
  });

  if (error) {

    console.error("[PASSWORD] Supabase rejected update:", {
      code: error.code,
      status: error.status
    });

    return {
      error: "Password update failed. Check your current password and account security requirements."
    };
  }

  // Remove the requirement only after Supabase
  // confirms that the password was changed.

  console.log("[PASSWORD] Password updated successfully.");

  if (required) {

    console.log("[PASSWORD] Completing account activation.");

    const admin = createAdminClient();

    const { error: metadataError } =
      await admin.auth.admin.updateUserById(
        user.id,
        {
          app_metadata: {
            gso_must_change_password: false
          }
        }
      );

    if (metadataError) {

      console.error("[PASSWORD] Account activation failed:", {
        code: metadataError.code,
        status: metadataError.status
      });

      return {
        error:
          "Your password was changed, but account activation could not be completed. Use your new password as the current password and contact the administrator."
      };

    }

    // Require a fresh login after activation.

    console.log("[PASSWORD] Account activation completed.");

    await clearDuoSession();

    console.log("[PASSWORD] Signing out current session.");

    const { error: logoutError } =
      await supabase.auth.signOut({
        scope: "local"
      });

    if (logoutError) {

      console.error("[PASSWORD] Sign-out failed:", {
        code: logoutError.code,
        status: logoutError.status
      });

      return {
        error:
          "Password changed successfully. Please sign out and sign in again using your new password."
      };

    }

    console.log("[PASSWORD] Password setup complete.");
    redirect("/login");

  }

  return { success: true };

}
