"use server";

import { requireStudent } from "@/auth/session";
import { submitStudentAssessment } from "@/server/student-assignments";
import { redirect } from "next/navigation";

export async function submitStudentAssessmentAction(
  takingId: string,
  formData: FormData,
): Promise<void> {
  const session = await requireStudent();
  const answers: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("answer_")) {
      answers[key.slice("answer_".length)] = String(value);
    }
  }

  const result = await submitStudentAssessment(
    takingId,
    session.userId,
    answers,
  );
  if (!result.ok) {
    throw new Error(result.error);
  }

  redirect("/student/assignments");
}
