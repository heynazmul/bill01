// Supabase requires at least 6 characters by default; keep the check in one
// place so the sign-up and reset screens agree.
export const MIN_PASSWORD_LENGTH = 6;

export function validateNewPassword(password: string, confirm: string): string | null {
  if (!password) return "Enter a new password";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  if (password !== confirm) return "Passwords do not match";
  return null;
}
