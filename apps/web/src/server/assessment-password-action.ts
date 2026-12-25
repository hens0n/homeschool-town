"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { markAssessmentUnlocked } from "@/auth/assessment-unlock";
import { verifyAssessmentSecret } from "@/auth/password";
import { requireStudent } from "@/auth/session";
import { db } from "@/db/client";
import { assignmentTakings, assignments } from "@/db/schema";
import { getRequiredAssessmentPasswordForStudent } from "@/server/settings";

const takingIdSchema = z.string().uuid();
const passwordSchema = z.string().max(200);

export async function verifyAssessmentPasswordAction(
  takingId: string,
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireStudent();
  const parsedTakingId = takingIdSchema.safeParse(takingId);
  const parsed = passwordSchema.safeParse(password);
  if (!parsedTakingId.success || !parsed.success) {
    return { ok: false, error: "Incorrect assessment password." };
  }

  const [taking] = await db
    .select({ id: assignmentTakings.id })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(
      and(
        eq(assignmentTakings.id, parsedTakingId.data),
        eq(assignmentTakings.studentUserId, session.userId),
        eq(assignmentTakings.status, "Incomplete"),
        eq(assignments.flow, "OnlineAssessment"),
      ),
    )
    .limit(1);

  if (!taking) {
    return { ok: false, error: "Assessment is not available." };
  }

  const required = await getRequiredAssessmentPasswordForStudent(
    session.userId,
  );
  if (!required) {
    return { ok: true };
  }
  const ok = await verifyAssessmentSecret(parsed.data.trim(), required);
  if (!ok) {
    return { ok: false, error: "Incorrect assessment password." };
  }

  await markAssessmentUnlocked(taking.id, session.userId, required);
  return { ok: true };
}
