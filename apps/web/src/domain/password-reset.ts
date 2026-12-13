export type PasswordResetValidation =
  | { ok: true }
  | { ok: false; error: string };

export const MIN_PASSWORD_LENGTH = 8;

export function validatePasswordReset(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): PasswordResetValidation {
  if (!input.currentPassword) {
    return { ok: false, error: "Current password is required" };
  }
  if (input.newPassword.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    };
  }
  if (input.newPassword !== input.confirmPassword) {
    return { ok: false, error: "Passwords do not match" };
  }
  return { ok: true };
}
