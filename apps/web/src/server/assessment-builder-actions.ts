"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import {
  createQuestionForAssignment,
  deleteQuestionForAssignment,
  moveQuestionForAssignment,
  updateQuestionForAssignment,
} from "@/server/assessment-builder";
import { revalidateCourseSurfaces } from "@/server/revalidate";

const saveQuestionSchema = z
  .object({
    courseId: z.string().uuid(),
    lessonId: z.string().uuid(),
    assignmentId: z.string().uuid(),
    questionId: z.string().uuid().optional(),
    prompt: z.string().trim().min(1, "Question prompt is required").max(2000),
    questionType: z.enum(["short_answer", "multiple_choice"]),
    choices: z.array(z.string().trim().min(1).max(500)).max(10).optional(),
    correctAnswer: z
      .string()
      .trim()
      .min(1, "Correct answer is required")
      .max(500),
    pointsPossible: z.number().finite().positive("Points must be greater than 0").max(1000),
  })
  .superRefine((data, ctx) => {
    if (data.questionType === "multiple_choice") {
      const uniqueChoices = Array.from(new Set(data.choices ?? []));
      if (uniqueChoices.length < 2) {
        ctx.addIssue({
          code: "custom",
          message: "Multiple choice questions need at least 2 distinct choices.",
          path: ["choices"],
        });
      }
      if (!uniqueChoices.includes(data.correctAnswer)) {
        ctx.addIssue({
          code: "custom",
          message: "Select one of the choices as the correct answer.",
          path: ["correctAnswer"],
        });
      }
    }
  });

function revalidateBuilder(courseId: string, lessonId: string, assignmentId: string) {
  revalidatePath(`/courses/${courseId}/${lessonId}/assessment/${assignmentId}`);
  revalidateCourseSurfaces(courseId, {
    lessonIds: [lessonId],
    includeAssignments: true,
    includeStudentDashboard: true,
  });
}

export async function saveAssessmentQuestionAction(input: {
  courseId: string;
  lessonId: string;
  assignmentId: string;
  questionId?: string;
  prompt: string;
  questionType: "short_answer" | "multiple_choice";
  choices?: string[];
  correctAnswer: string;
  pointsPossible: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = saveQuestionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid question data.",
    };
  }

  const data = parsed.data;
  const normalizedChoices =
    data.questionType === "multiple_choice"
      ? Array.from(new Set(data.choices ?? []))
      : null;

  if (data.questionId) {
    const ok = await updateQuestionForAssignment(
      session.userId,
      data.courseId,
      data.lessonId,
      data.assignmentId,
      data.questionId,
      {
        prompt: data.prompt,
        correctAnswer: data.correctAnswer,
        pointsPossible: data.pointsPossible,
        choices: normalizedChoices,
      },
    );
    if (!ok) {
      return { ok: false, error: "Question not found." };
    }
  } else {
    const created = await createQuestionForAssignment(
      session.userId,
      data.courseId,
      data.lessonId,
      data.assignmentId,
      {
        prompt: data.prompt,
        correctAnswer: data.correctAnswer,
        pointsPossible: data.pointsPossible,
        choices: normalizedChoices,
      },
    );
    if (!created) {
      return { ok: false, error: "Assessment not found." };
    }
  }

  revalidateBuilder(data.courseId, data.lessonId, data.assignmentId);
  return { ok: true };
}

export async function deleteAssessmentQuestionAction(input: {
  courseId: string;
  lessonId: string;
  assignmentId: string;
  questionId: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = z
    .object({
      courseId: z.string().uuid(),
      lessonId: z.string().uuid(),
      assignmentId: z.string().uuid(),
      questionId: z.string().uuid(),
    })
    .safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid request." };
  }

  const result = await deleteQuestionForAssignment(
    session.userId,
    parsed.data.courseId,
    parsed.data.lessonId,
    parsed.data.assignmentId,
    parsed.data.questionId,
  );
  if (!result.ok) return result;

  revalidateBuilder(
    parsed.data.courseId,
    parsed.data.lessonId,
    parsed.data.assignmentId,
  );
  return { ok: true };
}

export async function moveAssessmentQuestionAction(input: {
  courseId: string;
  lessonId: string;
  assignmentId: string;
  questionId: string;
  direction: "up" | "down";
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = z
    .object({
      courseId: z.string().uuid(),
      lessonId: z.string().uuid(),
      assignmentId: z.string().uuid(),
      questionId: z.string().uuid(),
      direction: z.enum(["up", "down"]),
    })
    .safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid request." };
  }

  const ok = await moveQuestionForAssignment(
    session.userId,
    parsed.data.courseId,
    parsed.data.lessonId,
    parsed.data.assignmentId,
    parsed.data.questionId,
    parsed.data.direction,
  );
  if (!ok) {
    return { ok: false, error: "Could not reorder question." };
  }

  revalidateBuilder(
    parsed.data.courseId,
    parsed.data.lessonId,
    parsed.data.assignmentId,
  );
  return { ok: true };
}
