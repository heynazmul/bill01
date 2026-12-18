// Supabase sends auth errors back either in the query string (PKCE) or in the
// URL hash (implicit flow). Keep the parsing in one place so every callback
// screen shows the same message.
export function authLinkError(search = "", hash = ""): string | null {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));

  const description =
    query.get("error_description") ??
    fragment.get("error_description") ??
    query.get("error") ??
    fragment.get("error");

  if (!description) return null;

  const code = query.get("error_code") ?? fragment.get("error_code");
  if (code === "otp_expired") {
    return "This link has expired or was already used. Request a new one.";
  }
  if (description === "access_denied") {
    return "Sign-in was cancelled before it finished.";
  }
  return description;
}
