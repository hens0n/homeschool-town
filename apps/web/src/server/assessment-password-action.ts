"use server";

import { requireStudent } from "@/auth/session";
import { getRequiredAssessmentPasswordForStudent } from "@/server/settings";

export async function verifyAssessmentPasswordAction(
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireStudent();
  const required = await getRequiredAssessmentPasswordForStudent(
    session.userId,
  );
  if (!required) {
    return { ok: true };
  }
  if (password.trim() === required) {
    return { ok: true };
  }
  return { ok: false, error: "Incorrect assessment password." };
}
