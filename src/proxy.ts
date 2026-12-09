import { APPROVAL_COOKIE, duoRequired, duoApproved, sessionId } from "@/lib/duo-pilot-session";
import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Next.js 16 renamed the `middleware` file convention to `proxy`.
// This still runs the standard @supabase/ssr session-refresh + route-guard pattern.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isProtectedRoute =
    pathname.startsWith("/dashboard") ||
    pathname === "/officer" ||
    pathname.startsWith("/officer/");
  const isLoginRoute = pathname.startsWith("/login");

  const needsDuoCheck =
    isProtectedRoute ||
    isLoginRoute ||
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname.startsWith("/api/");

  if (
    user &&
    duoRequired(user.email, user.app_metadata) &&
    needsDuoCheck
  ) {

    const claims =
      await supabase.auth.getClaims();

    const approved =
      !claims.error &&
      duoApproved(
        request.cookies.get(APPROVAL_COOKIE)?.value,
        user.id,
        sessionId(claims.data?.claims)
      );

    if (!approved) {

      if (pathname.startsWith("/api/")) {

        return NextResponse.json(
          { error: "Duo verification required." },
          { status: 403 }
        );

      }

      const url = request.nextUrl.clone();

      url.pathname = "/auth/duo/verify";
      url.search = "";

      const next =
        NextResponse.redirect(url, 303);

      for (const cookie of response.cookies.getAll()) {
        next.cookies.set(cookie);
      }

      return next;

    }

  }

  const mustChangePassword =
    user?.app_metadata?.gso_must_change_password === true;

  if (mustChangePassword) {

    if (pathname.startsWith("/api/")) {

      return NextResponse.json(
        {
          error: "You must change your temporary password."
        },
        { status: 403 }
      );

    }

    if (isProtectedRoute || isLoginRoute) {

      const url = request.nextUrl.clone();

      url.pathname = "/account";
      url.search = "";

      const next =
        NextResponse.redirect(url, 303);

      for (const cookie of response.cookies.getAll()) {
        next.cookies.set(cookie);
      }

      return next;

    }

  }

  if (!user && isProtectedRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && isLoginRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
