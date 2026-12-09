"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

export async function updateAlertStatus(
  alertId: number,
  status: "read" | "resolved",
  resolutionNotes: string = ""
) {

  await requireAdmin();

  if (
    !Number.isSafeInteger(alertId) ||
    alertId <= 0 ||
    !["read", "resolved"].includes(status)
  ) {
    return {
      error: "Invalid alert information."
    };
  }

  if (typeof resolutionNotes !== "string") {
    return {
      error: "Invalid resolution notes."
    };
  }

  const notes = resolutionNotes.trim();

  if (status === "resolved") {

    if (notes.length < 10) {
      return {
        error: "Please provide at least 10 characters of resolution notes."
      };
    }

    if (notes.length > 1000) {
      return {
        error: "Resolution notes must not exceed 1000 characters."
      };
    }

  }

  const supabase = await createClient();

  const { data, error } = await supabase
    .from("alerts")
    .update(
      status === "resolved"
        ? {
            status: "resolved",
            resolution_notes: notes
          }
        : {
            status: "read"
          }
    )
    .eq("alert_id", alertId)
    .in(
      "status",
      status === "read"
        ? ["pending"]
        : ["pending", "read"]
    )
    .select("alert_id")
    .maybeSingle();

  if (error) {

    console.error(
      "[ALERT UPDATE ERROR]",
      error
    );

    return {
      error: error.message
    };

  }

  if (!data) {
    return {
      error: "Alert not found or already processed. Refresh the page."
    };
  }

  revalidatePath("/dashboard/alerts");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/expiry");

  return undefined;

}
