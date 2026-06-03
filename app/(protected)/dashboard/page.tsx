import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/app/_components/logout-button";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-2xl font-semibold text-zinc-900">Dashboard</h1>
      <p className="mt-2 text-zinc-600">
        Signed in as{" "}
        <span className="font-medium text-zinc-900">{user.email}</span>
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <LogoutButton />
        <Link
          href="/profile"
          className="text-sm font-medium text-zinc-900 underline"
        >
          View your profile →
        </Link>
      </div>
    </main>
  );
}
