import {
  NextRequest,
  NextResponse
} from "next/server";

import {
  beginDuo,
  completeDuo,
  configuredOrigin,
  clearDuoSession,
  hasDuoApproval
} from "@/lib/duo-pilot";

import { createClient } from
  "@/lib/supabase/server";

import { duoRequired } from
  "@/lib/duo-pilot-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = {
  params: Promise<{ step: string }>;
};

function go(path: string) {

  const response = NextResponse.redirect(
    new URL(path, configuredOrigin()),
    303
  );

  response.headers.set(
    "Cache-Control",
    "no-store"
  );

  response.headers.set(
    "Referrer-Policy",
    "no-referrer"
  );

  return response;

}

export async function GET(
  request: NextRequest,
  context: Context
) {

  const { step } = await context.params;

  if (step === "callback") {

    try {

      await completeDuo(
        request.nextUrl.searchParams.get("state"),
        request.nextUrl.searchParams.get("duo_code")
      );

      return go("/dashboard");

    } catch {
      console.error("[GSO-DUO] CALLBACK FAILED");
      return go("/auth/duo/verify?failed=1");

    }

  }

  if (!["verify", "test"].includes(step)) {
    return new NextResponse("Not found.", {
      status: 404
    });
  }

  const supabase = await createClient();

  const { data: { user } } =
    await supabase.auth.getUser();

  if (!user) {
    return go("/login");
  }

  if (!duoRequired(user.email, user.app_metadata)) {
    return go("/dashboard");
  }

  if (await hasDuoApproval()) {
    return go("/dashboard");
  }

  const failed =
    request.nextUrl.searchParams.get("failed") === "1";

  const errorMessage = failed
    ? '<p style="color:#b91c1c">Verification failed, was denied, or expired. Please try again.</p>'
    : "";

  return new NextResponse(

    '<!DOCTYPE html>' +
    '<html lang="en">' +
    '<head>' +
    '<meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>GSO-PMS | Login Verification</title>' +
    '</head>' +

    '<body style="background:#f7f7f7;font-family:Arial;padding:24px;">' +

    '<main style="max-width:440px;margin:70px auto;background:white;border:1px solid #ddd;border-radius:16px;padding:32px;text-align:center;">' +

    '<h1>GSO-PMS</h1>' +

    '<h2>Two-Factor Authentication</h2>' +

    '<p style="color:#666">Approve the login request on your registered mobile device to continue.</p>' +

    errorMessage +

    '<form method="post" action="/auth/duo/verify">' +

    '<button name="action" value="retry" style="width:100%;padding:14px;background:#171717;color:white;border:0;border-radius:8px;cursor:pointer;">Send Duo Push</button>' +

    '<button name="action" value="cancel" style="margin-top:12px;width:100%;padding:12px;background:white;border:1px solid #ddd;border-radius:8px;cursor:pointer;">Cancel and Sign Out</button>' +

    '</form>' +

    '<p style="color:#777;font-size:12px;margin-top:24px;">Municipality of Villanueva - General Services Office</p>' +

    '</main></body></html>',

    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "same-origin"
      }
    }

  );

}

export async function POST(
  request: NextRequest,
  context: Context
) {

  const { step } = await context.params;

  if (!["verify", "test"].includes(step)) {
    return new NextResponse("Not found.", {
      status: 404
    });
  }

  if (
    request.headers.get("origin") !==
    configuredOrigin()
  ) {
    return new NextResponse(
      "Invalid HTTPS origin.",
      { status: 403 }
    );
  }

  const data = await request.formData();

  if (data.get("action") === "cancel") {

    const supabase = await createClient();

    await clearDuoSession();

    await supabase.auth.signOut({
      scope: "local"
    });

    return go("/login");

  }

  try {

    const url = await beginDuo();

    return NextResponse.redirect(url, 303);

  
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : String(error);

    console.error("[GSO-DUO] BEGIN FAILED", {
      name:
        error instanceof Error
          ? error.name
          : "UnknownError",
      message: message.replace(
        /(secret|token|authorization)\s*[:=]\s*[^,\s]+/gi,
        "$1=[REDACTED]"
      ),
    });

    return go("/auth/duo/verify?failed=1");
  }


}
