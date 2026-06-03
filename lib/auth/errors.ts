type AuthErrorLike = {
  message?: string;
  code?: string;
} | null;

export function toAuthUserMessage(error: AuthErrorLike): string {
  if (!error?.message) return "Something went wrong. Please try again.";

  const code = error.code?.toLowerCase();

  if (code === "email_address_invalid") {
    return "This email address is not accepted. Use a real inbox (e.g. name@gmail.com). Test domains like example.com are blocked.";
  }

  if (code === "email_address_not_authorized") {
    return "Cannot send a confirmation email to this address. For development, disable Confirm email in Supabase, or configure custom SMTP.";
  }

  if (code === "signup_disabled") {
    return "New sign-ups are disabled. Contact the site administrator.";
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit"
  ) {
    return "Too many sign-up attempts. Wait a few minutes, then try again—or sign in if you already have an account. For local dev, turn off Confirm email in Supabase to avoid sending messages on every attempt.";
  }

  const m = error.message.toLowerCase();

  if (m.includes("invalid login credentials")) {
    return "Invalid email or password.";
  }
  if (m.includes("user already registered") || code === "email_exists") {
    return "An account with this email already exists.";
  }
  if (m.includes("email") && m.includes("invalid")) {
    return "This email address is not accepted. Check the address and try again.";
  }
  if (m.includes("password")) {
    return "Password does not meet requirements.";
  }
  if (m.includes("rate limit")) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }

  return "Something went wrong. Please try again.";
}
