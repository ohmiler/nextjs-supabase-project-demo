import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Server Supabase client for Server Components, Server Actions, and Route Handlers.
 *
 * Cookie-based auth (via @supabase/ssr):
 * - The user's session lives in request/response cookies managed by Next.js.
 * - createServerClient bridges Supabase Auth with that cookie jar so the same
 *   session is visible on the server and in middleware without localStorage.
 * - setAll may throw in Server Components (read-only cookie context); middleware
 *   refreshes tokens on the next request when that happens.
 *
 * Use getUser() for auth checks — it validates the JWT with Supabase Auth.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Component: cookies are read-only here; middleware refreshes session.
          }
        },
      },
    }
  );
}
