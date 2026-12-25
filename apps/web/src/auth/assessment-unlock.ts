import { cookies } from "next/headers";
import {
  ASSESSMENT_UNLOCK_TTL_SECONDS,
  assessmentPasswordFingerprint,
  decodeAssessmentUnlockToken,
  encodeAssessmentUnlockToken,
  isAssessmentUnlockValid,
} from "@/auth/session-token";

const UNLOCK_COOKIE_NAME = "town_assessment_unlocks";

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required");
  return secret;
}

export async function isAssessmentUnlocked(
  takingId: string,
  studentUserId: string,
  storedPassword: string,
): Promise<boolean> {
  const jar = await cookies();
  const raw = jar.get(UNLOCK_COOKIE_NAME)?.value;
  if (!raw) return false;

  const payload = decodeAssessmentUnlockToken(raw, getSecret(), studentUserId);
  return isAssessmentUnlockValid(payload, takingId, storedPassword);
}

export async function markAssessmentUnlocked(
  takingId: string,
  studentUserId: string,
  storedPassword: string,
): Promise<void> {
  const jar = await cookies();
  const secret = getSecret();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const existingRaw = jar.get(UNLOCK_COOKIE_NAME)?.value;
  const existing = existingRaw
    ? decodeAssessmentUnlockToken(existingRaw, secret, studentUserId, nowSeconds)
    : null;

  const nextEntries = {
    ...(existing?.t ?? {}),
    [takingId]: {
      exp: nowSeconds + ASSESSMENT_UNLOCK_TTL_SECONDS,
      pf: assessmentPasswordFingerprint(storedPassword),
    },
  };

  jar.set(
    UNLOCK_COOKIE_NAME,
    encodeAssessmentUnlockToken(
      { u: studentUserId, t: nextEntries },
      secret,
      nowSeconds,
    ),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ASSESSMENT_UNLOCK_TTL_SECONDS,
    },
  );
}

export async function clearAssessmentUnlocked(
  takingId: string,
  studentUserId: string,
): Promise<void> {
  const jar = await cookies();
  const raw = jar.get(UNLOCK_COOKIE_NAME)?.value;
  if (!raw) return;

  const secret = getSecret();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const existing = decodeAssessmentUnlockToken(
    raw,
    secret,
    studentUserId,
    nowSeconds,
  );
  if (!existing || !(takingId in existing.t)) return;

  delete existing.t[takingId];
  if (Object.keys(existing.t).length === 0) {
    jar.delete(UNLOCK_COOKIE_NAME);
    return;
  }

  jar.set(
    UNLOCK_COOKIE_NAME,
    encodeAssessmentUnlockToken(existing, secret, nowSeconds),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ASSESSMENT_UNLOCK_TTL_SECONDS,
    },
  );
}
