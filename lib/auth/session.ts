import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Server-side guard: send authenticated users away from guest-only auth pages. */
export async function redirectIfAuthenticated(
  destination = "/dashboard"
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect(destination);
  }
}
