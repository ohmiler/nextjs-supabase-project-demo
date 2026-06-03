import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/app/(protected)/profile/profile-form";

function isPermissionDenied(message: string): boolean {
  return message.toLowerCase().includes("permission denied");
}

export default async function ProfilePage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    console.error("[profile.page]", profileError.message);
    const permissionHint = isPermissionDenied(profileError.message)
      ? " Run supabase/migrations/003_profiles_grants.sql in the Supabase SQL Editor, then refresh."
      : "";

    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <h1 className="text-2xl font-semibold text-zinc-900">Profile</h1>
        <p
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          Could not load your profile. Please try again later.{permissionHint}
        </p>
      </main>
    );
  }

  const fullName =
    profile?.full_name ??
    (typeof user.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "");

  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <h1 className="text-2xl font-semibold text-zinc-900">Profile</h1>
      <p className="mt-1 text-sm text-zinc-600">{user.email}</p>
      {!profile ? (
        <p
          role="status"
          className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
        >
          No profile row yet. Save your name below to create one.
        </p>
      ) : null}
      <div className="mt-8">
        <ProfileForm initialFullName={fullName} />
      </div>
    </main>
  );
}
