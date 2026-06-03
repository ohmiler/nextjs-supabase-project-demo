"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toAuthUserMessage } from "@/lib/auth/errors";
import {
  normalizeEmail,
  validateConfirmPassword,
  validateEmail,
  validatePassword,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/browser";

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCheckEmail(false);

    const formData = new FormData(event.currentTarget);
    const email = formData.get("email");
    const password = formData.get("password");
    const confirmPassword = formData.get("confirmPassword");

    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    const confirmError = validateConfirmPassword(
      String(password),
      confirmPassword
    );
    if (confirmError) {
      setError(confirmError);
      return;
    }

    const normalizedEmail = normalizeEmail(String(email));

    setPending(true);
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/auth/callback`;
    // redirectTo must match Supabase allow list exactly (no ?next= query string)

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: normalizedEmail,
      password: String(password),
      options: {
        emailRedirectTo: redirectTo,
      },
    });

    if (signUpError) {
      const isRateLimit =
        signUpError.code === "over_email_send_rate_limit" ||
        signUpError.code === "over_request_rate_limit";
      if (!isRateLimit) {
        console.error("[auth.register]", signUpError.message, signUpError.code);
      }
      setError(toAuthUserMessage(signUpError));
      setPending(false);
      return;
    }

    if (data.user && !data.session) {
      setCheckEmail(true);
      setPending(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  if (checkEmail) {
    return (
      <div
        role="status"
        className="rounded-lg border border-green-200 bg-green-50 px-3 py-3 text-sm text-green-900"
      >
        <p className="font-medium">Check your email</p>
        <p className="mt-1">
          We sent a confirmation link. After confirming, sign in to continue.
        </p>
        <a
          href="/login"
          className="mt-3 inline-block font-medium text-green-900 underline"
        >
          Go to sign in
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
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium text-zinc-700">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className="rounded-lg border border-zinc-300 bg-white px-3 py-2 text-zinc-900 outline-none ring-zinc-400 focus:ring-2"
        />
        <p className="text-xs text-zinc-500">At least 8 characters</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="confirmPassword"
          className="text-sm font-medium text-zinc-700"
        >
          Confirm password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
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
        {pending ? "Please wait…" : "Create account"}
      </button>
    </form>
  );
}
