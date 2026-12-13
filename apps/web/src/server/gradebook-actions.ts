"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import {
  validateGradeSettings,
  type GradeDisplayMode,
  type GradeWeightCategory,
} from "@/domain/gradebook";
import { saveInlineGradesForParent } from "@/server/assignments";
import {
  saveCourseGradeSettings,
  updateAssignmentWeightCategory,
} from "@/server/gradebook";

const settingsSchema = z.object({
  courseId: z.string().uuid(),
  credits: z.number(),
  gradeScale: z.enum(["10-point", "7-point"]),
  gradeDisplay: z.enum(["cumulative", "report_period"]),
  useGradeWeights: z.boolean(),
  weightCategories: z.array(
    z.object({
      name: z.string(),
      weight: z.number(),
    }),
  ),
});

export async function saveCourseGradeSettingsAction(input: {
  courseId: string;
  credits: number;
  gradeScale: "10-point" | "7-point";
  gradeDisplay: GradeDisplayMode;
  useGradeWeights: boolean;
  weightCategories: GradeWeightCategory[];
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid grade settings" };
  }

  const validation = validateGradeSettings(parsed.data);
  if (!validation.ok) {
    return validation;
  }

  const saved = await saveCourseGradeSettings(
    session.userId,
    parsed.data.courseId,
    {
      credits: parsed.data.credits,
      gradeScale: parsed.data.gradeScale,
      gradeDisplay: parsed.data.gradeDisplay,
      useGradeWeights: parsed.data.useGradeWeights,
      weightCategories: parsed.data.weightCategories,
    },
  );
  if (!saved) {
    return { ok: false, error: "Course not found" };
  }

  revalidatePath(`/gradebook/${parsed.data.courseId}`);
  revalidatePath(`/student/gradebook/${parsed.data.courseId}`);
  revalidatePath("/gradebook");
  revalidatePath("/student/gradebook");
  revalidatePath(`/courses/${parsed.data.courseId}`);
  revalidatePath("/profile/transcript");
  return { ok: true };
}

const assignmentCategorySchema = z.object({
  courseId: z.string().uuid(),
  assignmentId: z.string().uuid(),
  weightCategory: z.string().min(1).max(100),
});

export async function updateAssignmentWeightCategoryAction(input: {
  courseId: string;
  assignmentId: string;
  weightCategory: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = assignmentCategorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid category" };
  }
  const updated = await updateAssignmentWeightCategory(
    session.userId,
    parsed.data.courseId,
    parsed.data.assignmentId,
    parsed.data.weightCategory,
  );
  if (!updated) {
    return { ok: false, error: "Assignment not found" };
  }
  revalidatePath(`/gradebook/${parsed.data.courseId}`);
  revalidatePath(`/student/gradebook/${parsed.data.courseId}`);
  revalidatePath("/gradebook");
  revalidatePath("/student/gradebook");
  return { ok: true };
}

const inlineGradesSchema = z.object({
  courseId: z.string().uuid(),
  updates: z
    .array(
      z.object({
        takingId: z.string().uuid(),
        pointsEarned: z.number().min(0).max(10000),
      }),
    )
    .min(1),
});

export async function saveGradebookInlineGradesAction(input: {
  courseId: string;
  updates: Array<{ takingId: string; pointsEarned: number }>;
}): Promise<void> {
  const session = await requireParent();
  const parsed = inlineGradesSchema.parse(input);
  await saveInlineGradesForParent(session.userId, parsed.updates);

  revalidatePath(`/gradebook/${parsed.courseId}`);
  revalidatePath(`/student/gradebook/${parsed.courseId}`);
  revalidatePath("/gradebook");
  revalidatePath("/student/gradebook");
  revalidatePath("/assignments");
  revalidatePath("/student/assignments");
  revalidatePath("/dashboard");
  revalidatePath("/student/dashboard");
  revalidatePath("/reports");
  revalidatePath("/alerts");
}
