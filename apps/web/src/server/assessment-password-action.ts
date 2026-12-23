"use server";

import { z } from "zod";
import { verifyAssessmentSecret } from "@/auth/password";
import { requireStudent } from "@/auth/session";
import { getRequiredAssessmentPasswordForStudent } from "@/server/settings";

const passwordSchema = z.string().max(200);

export async function verifyAssessmentPasswordAction(
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireStudent();
  const parsed = passwordSchema.safeParse(password);
  if (!parsed.success) {
    return { ok: false, error: "Incorrect assessment password." };
  }

  const required = await getRequiredAssessmentPasswordForStudent(
    session.userId,
  );
  if (!required) {
    return { ok: true };
  }
  const ok = await verifyAssessmentSecret(parsed.data.trim(), required);
  if (ok) {
    return { ok: true };
  }
  return { ok: false, error: "Incorrect assessment password." };
}
