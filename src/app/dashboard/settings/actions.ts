"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { blockedMessage, deleteErrorMessage } from "@/lib/delete-messages";
import type { FormActionState } from "@/hooks/use-form-success";


export async function createStaffAccount(
  _prevState: FormActionState,
  formData: FormData
): Promise<FormActionState> {

  await requireAdmin();

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {

    return {
      error: "Account creation is not configured on the server."
    };

  }

  const email = String(
    formData.get("email") ?? ""
  ).trim();

  const password = String(
    formData.get("password") ?? ""
  );

  let fullName = String(
    formData.get("full_name") ?? ""
  ).trim();

  const role = String(
    formData.get("role") ?? ""
  );

  if (!["admin", "staff", "accountable_officer"].includes(role)) {

    return {
      error: "Please select a valid account role."
    };

  }

  if (
    !email ||
    !email.includes("@") ||
    password.length < 12 ||
    new TextEncoder().encode(password).length > 72
  ) {

    return {
      error: "Enter a valid email and a temporary password of at least 12 characters."
    };

  }


  const supabase = await createClient();
  const admin = createAdminClient();

  let officerId: number | null = null;


  // VERIFY REGISTERED OFFICER AND OFFICE

  if (role === "accountable_officer") {

    officerId = Number(
      formData.get("officer_id")
    );

    if (
      !Number.isSafeInteger(officerId) ||
      officerId <= 0
    ) {

      return {
        error: "Please select an accountable officer."
      };

    }

    const { data: officer, error: officerError } =
      await supabase
        .from("accountable_officers")
        .select("first_name, last_name, status, office_id")
        .eq("officer_id", officerId)
        .single();

    if (
      officerError ||
      !officer ||
      officer.status !== "active" ||
      officer.office_id === null
    ) {

      return {
        error: "The officer must be active and assigned to an office."
      };

    }

    const {
      data: existingProfiles,
      error: existingError
    } = await admin
      .from("profiles")
      .select("id")
      .eq("accountable_officer_id", officerId)
      .limit(1);

    if (existingError) {
      console.error(
        "[GSO-PMS] Accountable Officer availability check failed:",
        {
          officerId,
          code: existingError.code,
          message: existingError.message,
          details: existingError.details,
          hint: existingError.hint,
        },
      );

      return {
        error: "Unable to verify officer account availability. Please try again or check the server logs."
      };
    }

    if (existingProfiles?.length) {
      return {
        error: "This accountable officer already has a login account."
      };
    }

    fullName =
      officer.first_name + " " + officer.last_name;

  }


  if (!fullName || fullName.length > 150) {

    return {
      error: "Please enter a valid full name."
    };

  }


  const needsRoleSetup = role !== "staff";


  // Use an undisclosed bootstrap password until
  // the final role and officer linkage are ready.

  const bootstrapPassword = needsRoleSetup
    ? "Gso!" + crypto.randomUUID()
    : password;


  const { data: created, error } =
    await admin.auth.admin.createUser({

      app_metadata: {
        gso_must_change_password: true
      },


      email,

      password: bootstrapPassword,

      email_confirm: !needsRoleSetup,

      user_metadata: {
        full_name: fullName
      }

    });

  if (error || !created.user) {

    return {
      error: error?.message ??
        "Unable to create the account."
    };

  }

  const userId = created.user.id;


  // REMOVE INCOMPLETE NEW ACCOUNTS IF SETUP FAILS

  async function rollback(message: string): Promise<FormActionState> {

    try {

      const { error: cleanupError } =
        await admin.auth.admin.deleteUser(userId);

      if (!cleanupError) {
        return { error: message };
      }

      await admin
        .from("profiles")
        .update({ status: "inactive" })
        .eq("id", userId);

    } catch {

      // An administrator must review the incomplete account.

    }

    return {
      error: message +
        " Account cleanup could not be confirmed. Review this account in Settings before retrying."
    };

  }


  try {

    // CREATE ADMIN ACCOUNT

    if (role === "admin") {

      const {
        data: updated,
        error: roleError
      } = await admin
        .from("profiles")
        .update({ role: "admin" })
        .eq("id", userId)
        .select("id");

      if (roleError || !updated?.length) {

        return await rollback(
          "Unable to configure the administrator role."
        );

      }

    }


    // CREATE ACCOUNTABLE OFFICER ACCOUNT

    if (
      role === "accountable_officer" &&
      officerId !== null
    ) {

      // Use the existing admin-authorized RPC.
      // This also verifies office and officer linkage.

      const {
        data: linked,
        error: linkError
      } = await supabase.rpc(
        "gso_ao_link",
        {
          p_user_id: userId,
          p_officer_id: officerId
        }
      );

      if (linkError || linked !== true) {

        return await rollback(
          linkError?.code === "23505"
            ? "This officer already has a linked account."
            : "Unable to link the accountable officer."
        );

      }

    }


    // CONFIRM THAT THE CORRECT ROLE WAS SAVED

    const {
      data: profile,
      error: profileError
    } = await admin
      .from("profiles")
      .select("role, status, accountable_officer_id")
      .eq("id", userId)
      .single();

    if (
      profileError ||
      !profile ||
      profile.role !== role ||
      profile.status !== "active" ||
      (
        role === "accountable_officer" &&
        profile.accountable_officer_id !== officerId
      )
    ) {

      return await rollback(
        "The account role could not be verified."
      );

    }


    // Activate the intended temporary password
    // only after the correct role is confirmed.

    if (needsRoleSetup) {

      const { error: passwordError } =
        await admin.auth.admin.updateUserById(
          userId,
          {
            password,
            email_confirm: true
          }
        );

      if (passwordError) {

        return await rollback(
          "Unable to finalize the account credentials."
        );

      }

    }

  } catch {

    return await rollback(
      "Unable to complete account setup."
    );

  }

  revalidatePath("/dashboard/settings");
  revalidatePath("/dashboard/officer-accounts");
  revalidatePath("/dashboard/audit-logs");

  return { success: true };

}

export async function updateUserRole(userId: string, role: "admin" | "staff") {
  await requireAdmin();
  const supabase = await createClient();

  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  return undefined;
}

export async function updateUserStatus(
  userId: string,
  status: "active" | "inactive",
) {
  await requireAdmin();
  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({ status })
    .eq("id", userId);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  return undefined;
}

export async function deleteUserAccount(userId: string) {
  const me = await requireAdmin();
  if (me.id === userId) {
    return { error: "You can't delete the account you are logged in with." };
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      error:
        "SUPABASE_SERVICE_ROLE_KEY is not configured on the server. Add it to .env.local (get it from Supabase Dashboard > Project Settings > API Keys) to enable account deletion.",
    };
  }

  const supabase = await createClient();
  const { data: target } = await supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", userId)
    .maybeSingle();
  const label = target?.full_name || target?.email || "This account";

  // Every PAR / ICS keeps the name of the user who issued it, so an account
  // that issued any cannot be removed - it can only be deactivated.
  const [par, ics] = await Promise.all([
    supabase
      .from("par_records")
      .select("*", { count: "exact", head: true })
      .eq("issued_by", userId),
    supabase
      .from("ics_records")
      .select("*", { count: "exact", head: true })
      .eq("issued_by", userId),
  ]);
  const issued = (par.count ?? 0) + (ics.count ?? 0);
  if (issued > 0) {
    return {
      error: `"${label}" can't be deleted because this account issued ${issued} PAR/ICS ${issued === 1 ? "record" : "records"}, and those must stay on file. Use Deactivate instead to stop this account from logging in.`,
    };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    return {
      error: `"${label}" could not be deleted (${error.message}). Use Deactivate instead if you only need to stop this account from logging in.`,
    };
  }

  revalidatePath("/dashboard/settings");
  return undefined;
}

export async function createCategory(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  await requireAdmin();
  const supabase = await createClient();

  const { error } = await supabase.from("categories").insert({
    category_name: formData.get("category_name") as string,
    description: (formData.get("description") as string) || null,
  });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  return { success: true };
}

export async function deleteCategory(categoryId: number) {
  await requireAdmin();
  const supabase = await createClient();

  const { data: category } = await supabase
    .from("categories")
    .select("category_name")
    .eq("category_id", categoryId)
    .maybeSingle();
  const label = category?.category_name ?? "This category";
  const advice = "Change those assets to another category first.";

  const assets = await supabase
    .from("assets")
    .select("*", { count: "exact", head: true })
    .eq("category_id", categoryId);

  const blocked = blockedMessage(
    label,
    [{ count: assets.count, singular: "asset", plural: "assets" }],
    advice,
  );
  if (blocked) return { error: blocked };

  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("category_id", categoryId);
  if (error) return { error: deleteErrorMessage(error, label, advice) };

  revalidatePath("/dashboard/settings");
  return undefined;
}

export async function createOffice(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  await requireAdmin();
  const supabase = await createClient();

  const { error } = await supabase.from("offices").insert({
    office_name: formData.get("office_name") as string,
    office_head: (formData.get("office_head") as string) || null,
    location: (formData.get("location") as string) || null,
  });
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  return { success: true };
}

export async function deleteOffice(officeId: number) {
  await requireAdmin();
  const supabase = await createClient();

  const { data: office } = await supabase
    .from("offices")
    .select("office_name")
    .eq("office_id", officeId)
    .maybeSingle();
  const label = office?.office_name ?? "This department";
  const advice =
    "Move those officers and assets to another department first. Movement history is kept permanently, so a department that appears in past movements cannot be deleted.";

  const [officers, assets, movements] = await Promise.all([
    supabase
      .from("accountable_officers")
      .select("*", { count: "exact", head: true })
      .eq("office_id", officeId),
    supabase
      .from("assets")
      .select("*", { count: "exact", head: true })
      .eq("assigned_office_id", officeId),
    supabase
      .from("asset_assignments")
      .select("*", { count: "exact", head: true })
      .eq("office_id", officeId),
  ]);

  const blocked = blockedMessage(
    label,
    [
      { count: officers.count, singular: "officer", plural: "officers" },
      { count: assets.count, singular: "asset", plural: "assets" },
      {
        count: movements.count,
        singular: "movement record",
        plural: "movement records",
      },
    ],
    advice,
  );
  if (blocked) return { error: blocked };

  const { error } = await supabase.from("offices").delete().eq("office_id", officeId);
  if (error) return { error: deleteErrorMessage(error, label, advice) };

  revalidatePath("/dashboard/settings");
  return undefined;
}

function parseTeamMemberForm(formData: FormData) {
  return {
    name: formData.get("name") as string,
    year_level: formData.get("year_level") as string,
    course: formData.get("course") as string,
    age: Number(formData.get("age")),
    sex: formData.get("sex") as string,
    address: formData.get("address") as string,
    contact_number: formData.get("contact_number") as string,
    email: formData.get("email") as string,
    future_summary: formData.get("future_summary") as string,
    photo_url: (formData.get("photo_url") as string) || null,
    sort_order: Number(formData.get("sort_order")) || 0,
  };
}

export async function createTeamMember(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  await requireAdmin();
  const supabase = await createClient();

  const { error } = await supabase.from("team_members").insert(parseTeamMemberForm(formData));
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  revalidatePath("/");
  return { success: true };
}

export async function updateTeamMember(
  id: number,
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  await requireAdmin();
  const supabase = await createClient();

  const { error } = await supabase
    .from("team_members")
    .update(parseTeamMemberForm(formData))
    .eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  revalidatePath("/");
  return { success: true };
}

export async function deleteTeamMember(id: number) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("team_members").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/settings");
  revalidatePath("/");
  return undefined;
}


export async function updateSiteBranding(
  _prevState: FormActionState,
  formData: FormData,
): Promise<FormActionState> {
  await requireAdmin();

  const supabase = await createClient();

  const logoUrl = (formData.get("logo_url") as string) || null;
  const faviconUrl = (formData.get("favicon_url") as string) || null;

  const { data, error } = await supabase
    .from("site_settings")
    .upsert(
      {
        id: true,
        logo_url: logoUrl,
        favicon_url: faviconUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    )
    .select("logo_url, favicon_url")
    .single();

  if (error) {
    return { error: `Failed to save branding: ${error.message}` };
  }

  if (!data) {
    return { error: "Branding settings were not saved." };
  }

  updateTag("site-settings");

  revalidatePath("/dashboard/settings");
  revalidatePath("/");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/movements");
  revalidatePath("/dashboard/assets");
  revalidatePath("/dashboard/records");

  return { success: true };
}
