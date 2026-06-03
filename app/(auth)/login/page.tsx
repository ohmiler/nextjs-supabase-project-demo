import Link from "next/link";
import { LoginForm } from "@/app/(auth)/login/login-form";
import { redirectIfAuthenticated } from "@/lib/auth/session";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

const CALLBACK_ERRORS: Record<string, string> = {
  auth_callback:
    "Sign-in link expired or is invalid. Please try again.",
  recovery_callback:
    "Password reset link expired or is invalid. Request a new link from Forgot password and open it in the same browser you used to send the email.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  await redirectIfAuthenticated();

  const params = await searchParams;
  const callbackMessage = params.error
    ? CALLBACK_ERRORS[params.error]
    : undefined;

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-zinc-900">Sign in</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-medium text-zinc-900 underline">
            Register
          </Link>
        </p>
        <p className="mt-2 text-sm text-zinc-600">
          <Link
            href="/forgot-password"
            className="font-medium text-zinc-900 underline"
          >
            Forgot password?
          </Link>
        </p>
        {callbackMessage ? (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {callbackMessage}
            {params.error === "recovery_callback" ? (
              <>
                {" "}
                <Link
                  href="/forgot-password"
                  className="font-medium text-red-900 underline"
                >
                  Request reset link
                </Link>
              </>
            ) : null}
          </p>
        ) : null}
        <div className="mt-6">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
