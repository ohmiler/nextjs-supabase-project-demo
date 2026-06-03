import { createBrowserClient } from "@supabase/ssr";

/**
 * Browser Supabase client for Client Components only.
 *
 * Cookie-based auth (via @supabase/ssr):
 * - Session tokens are stored in HTTP cookies, not localStorage.
 * - That keeps tokens out of JavaScript-accessible storage, which reduces
 *   exposure if an XSS bug ever runs in the browser.
 * - createBrowserClient reads/writes those cookies when Client Components
 *   need Supabase (e.g. realtime). Prefer Server Actions or server.ts for
 *   sign-in, sign-up, and other auth mutations so cookies stay in sync.
 *
 * Security: uses the public anon key only — never the service_role key.
 */
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
