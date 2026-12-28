import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  SESSION_TTL_SECONDS,
  decodeSessionToken,
  encodeSessionToken,
  type SessionPayload,
} from "@/auth/session-token";
import { isUuid } from "@/domain/uuid";
import { loadUserContext } from "@/server/auth-context";

export type { SessionPayload };

const COOKIE_NAME = "town_session";

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required");
  return secret;
}

export async function createSession(input: {
  userId: string;
  role: "parent" | "student";
  sessionVersion: number;
}): Promise<void> {
  const jar = await cookies();
  jar.set(COOKIE_NAME, encodeSessionToken(input, getSecret()), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function readSession(): Promise<SessionPayload | null> {
  const jar = await cookies();
  const value = jar.get(COOKIE_NAME)?.value;
  if (!value) return null;

  const decoded = decodeSessionToken(value, getSecret());
  if (!decoded || !isUuid(decoded.userId)) return null;

  const user = await loadUserContext(decoded.userId);
  if (
    !user ||
    user.role !== decoded.role ||
    user.sessionVersion !== decoded.sv
  ) {
    return null;
  }

  return decoded;
}

export async function clearSession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await readSession();
  if (!session) {
    redirect("/auth");
  }
  return session;
}

export async function requireParent(): Promise<SessionPayload> {
  const session = await readSession();
  if (!session || session.role !== "parent") {
    redirect("/auth");
  }
  return session;
}

export async function requireStudent(): Promise<SessionPayload> {
  const session = await readSession();
  if (!session || session.role !== "student") {
    redirect("/auth");
  }
  return session;
}