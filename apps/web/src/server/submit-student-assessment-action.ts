"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { clearAssessmentUnlocked } from "@/auth/assessment-unlock";
import { requireStudent } from "@/auth/session";
import { submitStudentAssessment } from "@/server/student-assignments";

const takingIdSchema = z.string().uuid();

export type SubmitStudentAssessmentResult = { ok: false; error: string };

export async function submitStudentAssessmentAction(
  takingId: string,
  formData: FormData,
): Promise<SubmitStudentAssessmentResult> {
  const session = await requireStudent();
  const parsedTakingId = takingIdSchema.safeParse(takingId);
  if (!parsedTakingId.success) {
    return { ok: false, error: "Invalid assessment" };
  }

  const answers: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("answer_")) {
      answers[key.slice("answer_".length)] = String(value);
    }
  }

  const result = await submitStudentAssessment(
    parsedTakingId.data,
    session.userId,
    answers,
  );
  if (!result.ok) {
    return { ok: false, error: result.error };
  }

  await clearAssessmentUnlocked(parsedTakingId.data, session.userId);
  redirect("/student/assignments");
}
