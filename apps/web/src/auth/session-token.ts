import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
export const ASSESSMENT_UNLOCK_TTL_SECONDS = 60 * 60 * 4;
const MAX_UNLOCK_ENTRIES = 20;

export type SessionPayload = {
  userId: string;
  role: "parent" | "student";
  sv: number;
  iat: number;
  exp: number;
};

export type AssessmentUnlockEntry = {
  exp: number;
  pf: string;
};

export type AssessmentUnlockPayload = {
  u: string;
  t: Record<string, AssessmentUnlockEntry>;
};

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

function verifyAndDecodeJson(value: string, secret: string): unknown | null {
  const dot = value.indexOf(".");
  if (dot === -1) return null;
  const payload = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  if (!payload || !sig) return null;

  const expected = sign(payload, secret);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function encodeSignedJson(data: unknown, secret: string): string {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function encodeSessionToken(
  input: {
    userId: string;
    role: "parent" | "student";
    sessionVersion: number;
  },
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): string {
  const payload: SessionPayload = {
    userId: input.userId,
    role: input.role,
    sv: input.sessionVersion,
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS,
  };
  return encodeSignedJson(payload, secret);
}

export function decodeSessionToken(
  value: string,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): SessionPayload | null {
  const raw = verifyAndDecodeJson(value, secret);
  if (!raw || typeof raw !== "object") return null;

  const data = raw as Partial<SessionPayload>;
  if (
    typeof data.userId !== "string" ||
    data.userId.length === 0 ||
    (data.role !== "parent" && data.role !== "student") ||
    typeof data.sv !== "number" ||
    !Number.isInteger(data.sv) ||
    data.sv < 1 ||
    typeof data.iat !== "number" ||
    !Number.isInteger(data.iat) ||
    typeof data.exp !== "number" ||
    !Number.isInteger(data.exp)
  ) {
    return null;
  }

  if (data.iat > data.exp || data.exp <= nowSeconds) {
    return null;
  }

  return {
    userId: data.userId,
    role: data.role,
    sv: data.sv,
    iat: data.iat,
    exp: data.exp,
  };
}

export function assessmentPasswordFingerprint(storedSecret: string): string {
  return createHash("sha256")
    .update(storedSecret)
    .digest("hex")
    .slice(0, 16);
}

export function decodeAssessmentUnlockToken(
  value: string,
  secret: string,
  studentUserId: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): AssessmentUnlockPayload | null {
  const raw = verifyAndDecodeJson(value, secret);
  if (!raw || typeof raw !== "object") return null;

  const data = raw as Partial<AssessmentUnlockPayload>;
  if (
    typeof data.u !== "string" ||
    data.u !== studentUserId ||
    !data.t ||
    typeof data.t !== "object" ||
    Array.isArray(data.t)
  ) {
    return null;
  }

  const pruned: Record<string, AssessmentUnlockEntry> = {};
  for (const [takingId, entry] of Object.entries(data.t)) {
    if (
      entry &&
      typeof entry === "object" &&
      typeof entry.exp === "number" &&
      Number.isInteger(entry.exp) &&
      entry.exp > nowSeconds &&
      typeof entry.pf === "string" &&
      entry.pf.length > 0
    ) {
      pruned[takingId] = { exp: entry.exp, pf: entry.pf };
    }
  }

  return { u: studentUserId, t: pruned };
}

export function encodeAssessmentUnlockToken(
  payload: AssessmentUnlockPayload,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): string {
  const activeEntries = Object.entries(payload.t)
    .filter(([, entry]) => entry.exp > nowSeconds)
    .sort((a, b) => b[1].exp - a[1].exp)
    .slice(0, MAX_UNLOCK_ENTRIES);

  return encodeSignedJson(
    {
      u: payload.u,
      t: Object.fromEntries(activeEntries),
    } satisfies AssessmentUnlockPayload,
    secret,
  );
}

export function isAssessmentUnlockValid(
  payload: AssessmentUnlockPayload | null,
  takingId: string,
  storedSecret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  if (!payload) return false;
  const entry = payload.t[takingId];
  if (!entry) return false;
  if (entry.exp <= nowSeconds) return false;
  const expectedPf = assessmentPasswordFingerprint(storedSecret);
  const actualBuf = Buffer.from(entry.pf);
  const expectedBuf = Buffer.from(expectedPf);
  return (
    actualBuf.length === expectedBuf.length &&
    timingSafeEqual(actualBuf, expectedBuf)
  );
}
