import { describe, expect, it } from "vitest";
import {
  ASSESSMENT_UNLOCK_TTL_SECONDS,
  SESSION_TTL_SECONDS,
  assessmentPasswordFingerprint,
  decodeAssessmentUnlockToken,
  decodeSessionToken,
  encodeAssessmentUnlockToken,
  encodeSessionToken,
  isAssessmentUnlockValid,
} from "@/auth/session-token";

const SECRET = "test-session-secret-12345";
const USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OTHER_USER_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TAKING_ID = "11111111-1111-4111-8111-111111111111";

describe("session token codec", () => {
  it("round-trips a valid session payload with iat, exp, and sv", () => {
    const now = 1_700_000_000;
    const token = encodeSessionToken(
      { userId: USER_ID, role: "student", sessionVersion: 2 },
      SECRET,
      now,
    );
    expect(decodeSessionToken(token, SECRET, now + 60)).toEqual({
      userId: USER_ID,
      role: "student",
      sv: 2,
      iat: now,
      exp: now + SESSION_TTL_SECONDS,
    });
  });

  it("rejects expired tokens", () => {
    const now = 1_700_000_000;
    const token = encodeSessionToken(
      { userId: USER_ID, role: "parent", sessionVersion: 1 },
      SECRET,
      now,
    );
    expect(
      decodeSessionToken(token, SECRET, now + SESSION_TTL_SECONDS),
    ).toBeNull();
    expect(
      decodeSessionToken(token, SECRET, now + SESSION_TTL_SECONDS + 1),
    ).toBeNull();
  });

  it("rejects tampered signatures and legacy tokens without exp/sv", () => {
    const now = 1_700_000_000;
    const token = encodeSessionToken(
      { userId: USER_ID, role: "parent", sessionVersion: 1 },
      SECRET,
      now,
    );
    expect(decodeSessionToken(`${token}x`, SECRET, now)).toBeNull();
    expect(decodeSessionToken(token, "wrong-secret", now)).toBeNull();

    const legacyPayload = Buffer.from(
      JSON.stringify({ userId: USER_ID, role: "parent" }),
    ).toString("base64url");
    expect(decodeSessionToken(`${legacyPayload}.fakesig`, SECRET, now)).toBeNull();
  });
});

describe("assessment unlock token codec", () => {
  it("validates unlock scoped to student, taking, expiry, and password fingerprint", () => {
    const now = 1_700_000_000;
    const pwHash = "scrypt:salt:hash-v1";
    const token = encodeAssessmentUnlockToken(
      {
        u: USER_ID,
        t: {
          [TAKING_ID]: {
            exp: now + ASSESSMENT_UNLOCK_TTL_SECONDS,
            pf: assessmentPasswordFingerprint(pwHash),
          },
        },
      },
      SECRET,
      now,
    );

    const decoded = decodeAssessmentUnlockToken(token, SECRET, USER_ID, now + 10);
    expect(isAssessmentUnlockValid(decoded, TAKING_ID, pwHash, now + 10)).toBe(
      true,
    );
    // Different password hash invalidates unlock
    expect(
      isAssessmentUnlockValid(decoded, TAKING_ID, "scrypt:salt:hash-v2", now + 10),
    ).toBe(false);
    // Different takingId is not unlocked
    expect(
      isAssessmentUnlockValid(
        decoded,
        "22222222-2222-4222-8222-222222222222",
        pwHash,
        now + 10,
      ),
    ).toBe(false);
    // Different student cannot reuse token
    expect(
      decodeAssessmentUnlockToken(token, SECRET, OTHER_USER_ID, now + 10),
    ).toBeNull();
    // Expired unlock is rejected
    expect(
      decodeAssessmentUnlockToken(
        token,
        SECRET,
        USER_ID,
        now + ASSESSMENT_UNLOCK_TTL_SECONDS,
      )?.t,
    ).toEqual({});
  });
});
