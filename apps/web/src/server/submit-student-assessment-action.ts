"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { clearAssessmentUnlocked } from "@/auth/assessment-unlock";
import { requireStudent } from "@/auth/session";
import { revalidateGradingSurfaces } from "@/server/revalidate";
import { submitStudentAssessment } from "@/server/student-assignments";

const takingIdSchema = z.string().uuid();
const MAX_ANSWER_LENGTH = 10_000;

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
      answers[key.slice("answer_".length)] = String(value).slice(
        0,
        MAX_ANSWER_LENGTH,
      );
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
  revalidateGradingSurfaces(result.courseId);
  redirect("/student/assignments");
}
