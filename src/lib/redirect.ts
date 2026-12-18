// Where to send someone after login, OAuth or account recovery.
//
// Only same-site paths are allowed so a crafted link cannot bounce a signed-in
// visitor to another domain.
export const DEFAULT_AFTER_LOGIN = "/dashboard";

const STORAGE_KEY = "postLoginRedirect";

export function safeRedirectPath(value: string | null | undefined): string {
  if (!value) return DEFAULT_AFTER_LOGIN;
  if (!value.startsWith("/") || value.startsWith("//")) return DEFAULT_AFTER_LOGIN;
  if (value.includes("\\")) return DEFAULT_AFTER_LOGIN;
  return value;
}

/** Remember the page a visitor was trying to open before they logged in. */
export function rememberPostLoginRedirect(path: string) {
  if (typeof window === "undefined") return;
  const safe = safeRedirectPath(path);
  if (safe === DEFAULT_AFTER_LOGIN) return;
  sessionStorage.setItem(STORAGE_KEY, safe);
}

/** Read and clear the remembered page. Falls back to the dashboard. */
export function takePostLoginRedirect(): string {
  if (typeof window === "undefined") return DEFAULT_AFTER_LOGIN;
  const value = sessionStorage.getItem(STORAGE_KEY);
  sessionStorage.removeItem(STORAGE_KEY);
  return safeRedirectPath(value);
}
