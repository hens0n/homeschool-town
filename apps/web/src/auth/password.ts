import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);

const KEY_LEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scryptAsync(password, salt, KEY_LEN)) as Buffer;
  return `scrypt:${salt.toString("base64")}:${derived.toString("base64")}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, saltB64, hashB64] = parts;
  const salt = Buffer.from(saltB64, "base64");
  const expected = Buffer.from(hashB64, "base64");
  const derived = (await scryptAsync(password, salt, expected.length)) as Buffer;
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

/**
 * Verifies a user-supplied secret against either an scrypt hash or a legacy
 * plaintext value without leaking length via timing.
 */
export async function verifyAssessmentSecret(
  candidate: string,
  stored: string,
): Promise<boolean> {
  if (stored.startsWith("scrypt:")) {
    return verifyPassword(candidate, stored);
  }
  const a = createHash("sha256").update(candidate).digest();
  const b = createHash("sha256").update(stored).digest();
  return timingSafeEqual(a, b);
}