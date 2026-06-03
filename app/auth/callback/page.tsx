import { Suspense } from "react";
import { AuthCallbackClient } from "@/app/auth/callback/auth-callback-client";

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center px-4 py-16">
          <p className="text-sm text-zinc-600">Loading…</p>
        </div>
      }
    >
      <AuthCallbackClient />
    </Suspense>
  );
}
