"use client";

import { useState } from "react";
import { toAuthUserMessage } from "@/lib/auth/errors";
import { setAuthPostLoginPath } from "@/lib/auth/redirect-cookie";
import { normalizeEmail, validateEmail } from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/browser";

const RESET_SENT_MESSAGE =
  "If an account exists for that email, we sent a password reset link. Check your inbox and spam folder.";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSent(false);

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email");

    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }

    setPending(true);

    // Remember destination; redirectTo must match Supabase allow list exactly (no query string).
    setAuthPostLoginPath("/reset-password");
    const redirectTo = `${window.location.origin}/auth/callback`;

    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      normalizeEmail(String(email)),
      { redirectTo }
    );

    if (resetError) {
      const isRateLimit =
        resetError.code === "over_email_send_rate_limit" ||
        resetError.code === "over_request_rate_limit";
      if (!isRateLimit) {
        console.error(
          "[auth.forgot-password]",
          resetError.message,
          resetError.code
        );
      }
      if (isRateLimit) {
        setError(toAuthUserMessage(resetError));
        setPending(false);
        return;
      }
    }

    setSent(true);
    setPending(false);
  }

  if (sent) {
    return (
      <div
        role="status"
        className="rounded-lg border border-green-200 bg-green-50 px-3 py-3 text-sm text-green-900"
      >
        <p className="font-medium">Check your email</p>
        <p className="mt-1">{RESET_SENT_MESSAGE}</p>
        <p className="mt-2 text-xs text-green-800">
          Open the link in the <strong>same browser</strong> you used here. Links
          expire after a short time.
        </p>
        <a
          href="/login"
          className="mt-3 inline-block font-medium text-green-900 underline"
        >
          Back to sign in
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="email" className="text-sm font-medium text-zinc-700">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none ring-zinc-400 focus:ring-2"
        />
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-800 disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send reset link"}
      </button>
    </form>
  );
}
