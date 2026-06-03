/** Cookie used to remember post-auth destination (e.g. /reset-password). */
export const AUTH_POST_LOGIN_PATH_COOKIE = "auth_post_login_path";

export function setAuthPostLoginPath(path: string) {
  document.cookie = `${AUTH_POST_LOGIN_PATH_COOKIE}=${encodeURIComponent(path)}; path=/; max-age=3600; SameSite=Lax`;
}

export function getAuthPostLoginPath(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${AUTH_POST_LOGIN_PATH_COOKIE}=([^;]*)`)
  );
  return match ? decodeURIComponent(match[1]) : null;
}

export function clearAuthPostLoginPath() {
  document.cookie = `${AUTH_POST_LOGIN_PATH_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}

export function safeRedirectPath(
  path: string | null | undefined,
  fallback: string
): string {
  if (!path || !path.startsWith("/") || path.startsWith("//")) {
    return fallback;
  }
  return path;
}
