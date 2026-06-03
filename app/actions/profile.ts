"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type ProfileActionState = {
  error?: string;
  success?: boolean;
};

export async function updateProfile(
  _prev: ProfileActionState,
  formData: FormData
): Promise<ProfileActionState> {
  const fullName = formData.get("fullName");

  if (typeof fullName !== "string" || fullName.trim().length === 0) {
    return { error: "Name is required." };
  }
  if (fullName.trim().length > 100) {
    return { error: "Name must be 100 characters or fewer." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "You must be signed in to update your profile." };
  }

  const trimmedName = fullName.trim();

  // Upsert: creates row if signup trigger missed it; RLS still requires id = auth.uid()
  const { data, error } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        full_name: trimmedName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[profile.update]", error.message, error.code);
    if (error.message.includes("permission denied")) {
      return {
        error:
          "Database permissions are missing. Run supabase/migrations/003_profiles_grants.sql in the Supabase SQL Editor.",
      };
    }
    return { error: "Could not update profile. Please try again." };
  }

  if (!data) {
    return { error: "Could not save profile. Please try again." };
  }

  revalidatePath("/profile");
  return { success: true };
}
