import Link from "next/link";
import { ResetPasswordForm } from "@/app/(auth)/reset-password/reset-password-form";

export default function ResetPasswordPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-zinc-900">Choose a new password</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Set a new password for your account.
        </p>
        <div className="mt-6">
          <ResetPasswordForm />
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
