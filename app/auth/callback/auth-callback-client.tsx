"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  clearAuthPostLoginPath,
  getAuthPostLoginPath,
  safeRedirectPath,
} from "@/lib/auth/redirect-cookie";
import { createClient } from "@/lib/supabase/browser";

/**
 * Exchanges the auth code in the browser so the PKCE verifier (stored when
 * reset/sign-up started) is available. Server Route Handlers cannot see it.
 */
export function AuthCallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function run() {
      const code = searchParams.get("code");
      const type = searchParams.get("type");
      const nextParam = searchParams.get("next");
      const cookieNext = getAuthPostLoginPath();

      if (!code) {
        router.replace("/login?error=auth_callback");
        return;
      }

      const supabase = createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        console.error("[auth.callback]", error.message, error.code);
        const isRecovery =
          type === "recovery" ||
          cookieNext?.includes("reset-password") ||
          nextParam?.includes("reset-password");
        clearAuthPostLoginPath();
        router.replace(
          `/login?error=${isRecovery ? "recovery_callback" : "auth_callback"}`
        );
        return;
      }

      clearAuthPostLoginPath();

      let next = nextParam;
      if (!next && type === "recovery") next = "/reset-password";
      if (!next && cookieNext) next = cookieNext;

      const nextPath = safeRedirectPath(next, "/dashboard");
      router.replace(nextPath);
      router.refresh();
    }

    run();
  }, [router, searchParams]);

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <p className="text-sm text-zinc-600">Completing sign in…</p>
    </div>
  );
}
