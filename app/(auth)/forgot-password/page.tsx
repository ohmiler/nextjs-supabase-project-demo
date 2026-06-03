import Link from "next/link";
import { ForgotPasswordForm } from "@/app/(auth)/forgot-password/forgot-password-form";
import { redirectIfAuthenticated } from "@/lib/auth/session";

export default async function ForgotPasswordPage() {
  await redirectIfAuthenticated();

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-zinc-900">Reset password</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Enter your email and we&apos;ll send a link to choose a new password.
        </p>
        <div className="mt-6">
          <ForgotPasswordForm />
        </div>
        <p className="mt-6 text-center text-sm text-zinc-600">
          <Link href="/login" className="font-medium text-zinc-900 underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
