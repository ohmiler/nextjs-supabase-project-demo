import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase session on each matched request and returns the
 * current user for route protection in root middleware.ts.
 *
 * Cookie-based auth (via @supabase/ssr):
 * - Access/refresh tokens must stay fresh; middleware runs before RSC and can
 *   write Set-Cookie on the outgoing response via the cookie adapter below.
 * - Without this pass, expired sessions might reach protected routes until a
 *   Server Component happens to refresh — middleware closes that gap.
 * - getUser() validates the session with Supabase (do not rely on stale JSON).
 *
 * Call updateSession from middleware.ts only — keep business logic out of here.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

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
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabaseResponse, user };
}
