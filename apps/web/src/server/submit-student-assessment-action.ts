"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStudent } from "@/auth/session";
import { submitStudentAssessment } from "@/server/student-assignments";

const takingIdSchema = z.string().uuid();

export async function submitStudentAssessmentAction(
  takingId: string,
  formData: FormData,
): Promise<void> {
  const session = await requireStudent();
  const parsedTakingId = takingIdSchema.safeParse(takingId);
  if (!parsedTakingId.success) {
    throw new Error("Invalid assessment");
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
    throw new Error(result.error);
  }

  redirect("/student/assignments");
}
