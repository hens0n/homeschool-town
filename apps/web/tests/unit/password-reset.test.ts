import { describe, expect, it } from "vitest";
import { validatePasswordReset } from "@/domain/password-reset";

describe("validatePasswordReset", () => {
  it("rejects missing current password, short new password, and mismatched confirmation", () => {
    expect(
      validatePasswordReset({
        currentPassword: "",
        newPassword: "newpassword123",
        confirmPassword: "newpassword123",
      }),
    ).toEqual({ ok: false, error: "Current password is required" });

    expect(
      validatePasswordReset({
        currentPassword: "password123",
        newPassword: "short",
        confirmPassword: "short",
      }),
    ).toEqual({
      ok: false,
      error: "New password must be at least 8 characters",
    });

    expect(
      validatePasswordReset({
        currentPassword: "password123",
        newPassword: "newpassword123",
        confirmPassword: "different123",
      }),
    ).toEqual({ ok: false, error: "Passwords do not match" });
  });

  it("accepts valid password reset inputs", () => {
    expect(
      validatePasswordReset({
        currentPassword: "password123",
        newPassword: "newpassword123",
        confirmPassword: "newpassword123",
      }),
    ).toEqual({ ok: true });
  });
});
