/**
 * Rules for a new admin password. Pure and client-safe: the dashboard form
 * and `POST /api/admin/password` use the same function, so change the rules
 * only here.
 */
export const PASSWORD_MIN_LENGTH = 12;
/** bcrypt ignores everything after 72 bytes, so longer input is refused. */
export const PASSWORD_MAX_BYTES = 72;

/** Error message for an unacceptable new password, or null if it's fine. */
export function newPasswordError(password: string): string | null {
  if ([...password].length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) {
    return `At most ${PASSWORD_MAX_BYTES} bytes (bcrypt ignores the rest).`;
  }
  if (password.trim() !== password) {
    return "No spaces at the start or end.";
  }
  return null;
}
