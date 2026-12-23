import { describe, expect, it } from "vitest";
import { hashPassword, verifyAssessmentSecret } from "@/auth/password";
import { isUuid } from "@/domain/uuid";

describe("isUuid", () => {
  it("accepts valid v4/general UUIDs and rejects malformed strings", () => {
    expect(isUuid("11111111-1111-4111-8111-111111111111")).toBe(true);
    expect(isUuid("AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("11111111-1111-4111-8111-11111111111")).toBe(false);
    expect(isUuid("")).toBe(false);
  });
});

describe("verifyAssessmentSecret", () => {
  it("verifies scrypt-hashed assessment passwords", async () => {
    const stored = await hashPassword("quizpass");
    expect(stored.startsWith("scrypt:")).toBe(true);
    await expect(verifyAssessmentSecret("quizpass", stored)).resolves.toBe(true);
    await expect(verifyAssessmentSecret("wrong", stored)).resolves.toBe(false);
  });

  it("verifies legacy plaintext values safely", async () => {
    await expect(verifyAssessmentSecret("legacy123", "legacy123")).resolves.toBe(
      true,
    );
    await expect(verifyAssessmentSecret("legacy12", "legacy123")).resolves.toBe(
      false,
    );
  });
});
