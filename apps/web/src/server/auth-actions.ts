"use server";

import { randomInt } from "node:crypto";
import { hashPassword, verifyPassword } from "@/auth/password";
import { clearSession, createSession } from "@/auth/session";
import { db } from "@/db/client";
import { isPgUniqueViolation } from "@/db/errors";
import { households, users } from "@/db/schema";
import { MIN_PASSWORD_LENGTH } from "@/domain/password-reset";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";

export async function loginAction(
  _prev: string | null,
  formData: FormData,
): Promise<string | null> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return "Invalid email or password";
  }

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    return "Invalid email or password";
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    return "Invalid email or password";
  }

  await createSession({
    userId: user.id,
    role: user.role,
    sessionVersion: user.sessionVersion,
  });
  redirect(user.role === "student" ? "/student/dashboard" : "/dashboard");
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect("/auth");
}

const registerSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z.string().trim().email("Enter a valid email address").max(200),
  password: z
    .string()
    .min(
      MIN_PASSWORD_LENGTH,
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    ),
  confirmPassword: z.string(),
});

export async function registerParentAction(input: {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<{ ok: false; error: string }> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid registration details",
    };
  }
  if (parsed.data.password !== parsed.data.confirmPassword) {
    return { ok: false, error: "Passwords do not match" };
  }

  const email = parsed.data.email.toLowerCase();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing) {
    return { ok: false, error: "An account with this email already exists" };
  }

  const fullName = `${parsed.data.firstName} ${parsed.data.lastName}`;
  const accountNumber = `ht-${randomInt(10_000_000, 100_000_000)}`;
  const passwordHash = await hashPassword(parsed.data.password);

  let created: { id: string; sessionVersion: number };
  try {
    created = await db.transaction(async (tx) => {
      const [household] = await tx
        .insert(households)
        .values({
          name: `${parsed.data.lastName} Household`,
          accountNumber,
        })
        .returning({ id: households.id });

      const [createdUser] = await tx
        .insert(users)
        .values({
          householdId: household.id,
          role: "parent",
          name: fullName,
          email,
          passwordHash,
          canGrade: true,
        })
        .returning({ id: users.id, sessionVersion: users.sessionVersion });

      return createdUser;
    });
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      return { ok: false, error: "An account with this email already exists" };
    }
    throw error;
  }

  await createSession({
    userId: created.id,
    role: "parent",
    sessionVersion: created.sessionVersion,
  });
  redirect("/dashboard");
}
