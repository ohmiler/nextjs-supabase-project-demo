/** Domains Supabase Auth commonly rejects (see email_address_invalid). */
const BLOCKED_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.org",
  "test.com",
  "localhost",
]);

const EMAIL_RE =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: unknown): string | null {
  if (typeof email !== "string" || email.trim() === "") {
    return "Email is required.";
  }

  const normalized = normalizeEmail(email);

  if (!EMAIL_RE.test(normalized)) {
    return "Enter a valid email address.";
  }

  const domain = normalized.split("@")[1];
  if (domain && BLOCKED_EMAIL_DOMAINS.has(domain)) {
    return "Test domains (e.g. example.com) are not supported. Use a real email address.";
  }

  return null;
}

export function validatePasswordRequired(password: unknown): string | null {
  if (typeof password !== "string" || password.length === 0) {
    return "Password is required.";
  }
  return null;
}

export function validateConfirmPassword(
  password: string,
  confirmPassword: unknown
): string | null {
  if (
    typeof confirmPassword !== "string" ||
    confirmPassword !== password
  ) {
    return "Passwords do not match.";
  }
  return null;
}

export function validatePassword(password: unknown): string | null {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  return null;
}
