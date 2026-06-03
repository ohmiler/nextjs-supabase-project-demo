"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  validateEmail,
  validatePasswordRequired,
} from "@/lib/auth/validation";

export type SignInState = {
  error?: string;
};

const LOGIN_FAILED_MESSAGE = "Invalid email or password.";

export async function signIn(
  _prev: SignInState,
  formData: FormData
): Promise<SignInState> {
  const email = formData.get("email");
  const password = formData.get("password");

  const emailError = validateEmail(email);
  if (emailError) return { error: emailError };
  const passwordError = validatePasswordRequired(password);
  if (passwordError) return { error: passwordError };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(email).trim(),
    password: String(password),
  });

  if (error) {
    console.error("[auth.signIn]", error.message);
    return { error: LOGIN_FAILED_MESSAGE };
  }

  redirect("/dashboard");
}
