"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  validateConfirmPassword,
  validatePassword,
} from "@/lib/auth/validation";
import { createClient } from "@/lib/supabase/browser";

export function ResetPasswordForm() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    async function initSession() {
      const supabase = createClient();
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");

      if (code) {
        const { error: exchangeError } =
          await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          console.error(
            "[auth.reset-password]",
            exchangeError.message,
            exchangeError.code
          );
          setError(
            "This reset link is invalid or expired. Request a new one from Forgot password, and open it in the same browser."
          );
          setReady(true);
          return;
        }
        window.history.replaceState({}, "", "/reset-password");
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      setHasSession(!!user);
      setReady(true);
    }

    initSession();
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const password = formData.get("password");
    const confirmPassword = formData.get("confirmPassword");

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

    setPending(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({
      password: String(password),
    });

    if (updateError) {
      console.error(
        "[auth.reset-password]",
        updateError.message,
        updateError.code
      );
      setError(
        "Could not update your password. Request a new reset link and try again."
      );
      setPending(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  if (!ready) {
    return <p className="text-sm text-zinc-600">Loading…</p>;
  }

  if (!hasSession && !error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-3 text-sm text-amber-900"
      >
        <p className="font-medium">Link required</p>
        <p className="mt-1">
          Open the reset link from your email in this browser, or request a new
          one.
        </p>
        <a
          href="/forgot-password"
          className="mt-3 inline-block font-medium text-amber-900 underline"
        >
          Request reset link
        </a>
      </div>
    );
  }

  if (!hasSession && error) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
      >
        {error}
        <a
          href="/forgot-password"
          className="mt-3 block font-medium text-red-900 underline"
        >
          Request a new reset link
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-sm font-medium text-zinc-700">
          New password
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
          Confirm new password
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
        {pending ? "Saving…" : "Update password"}
      </button>
    </form>
  );
}
