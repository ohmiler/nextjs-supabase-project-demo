import { type NextRequest, NextResponse } from "next/server";
import { withSessionCookies } from "@/lib/supabase/apply-session-cookies";
import { updateSession } from "@/lib/supabase/middleware";

/** Routes that require a valid Supabase session (cookie-based). */
const PROTECTED_ROUTES = ["/dashboard", "/profile"] as const;

/** Guest auth pages — signed-in users are redirected to the dashboard. */
const GUEST_AUTH_ROUTES = ["/login", "/register", "/forgot-password"] as const;

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

function isGuestAuthPath(pathname: string): boolean {
  return GUEST_AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

/**
 * Runs before matched App Router requests.
 *
 * 1. Refreshes the Supabase session from HTTP cookies (@supabase/ssr).
 * 2. Validates the user with auth.getUser() (server-side JWT check).
 * 3. Blocks /dashboard and /profile when there is no authenticated user.
 * 4. Redirects signed-in users away from /login, /register, and /forgot-password.
 *
 * Redirect responses must copy session cookies from the refresh response
 * or the browser will not see an updated session (breaks cross-tab access).
 */
export async function middleware(request: NextRequest) {
  const { supabaseResponse, user } = await updateSession(request);
  const { pathname } = request.nextUrl;

  if (isProtectedPath(pathname) && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    const redirectResponse = NextResponse.redirect(loginUrl);
    return withSessionCookies(supabaseResponse, redirectResponse);
  }

  if (user && isGuestAuthPath(pathname)) {
    const redirectResponse = NextResponse.redirect(
      new URL("/dashboard", request.url)
    );
    return withSessionCookies(supabaseResponse, redirectResponse);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
