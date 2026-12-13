"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import {
  COURSE_COLORS,
  COURSE_GRADE_SCALES,
  REPORT_PERIOD_TYPES,
  SCHEDULE_TYPES,
  WEEKDAYS,
  type Weekday,
} from "@/domain/course-options";
import {
  createCourseForParent,
  enrollStudentInCourseForParent,
  removeEnrollmentForParent,
  saveCoursePlanForParent,
  updateCourseForParent,
  updateCourseStatusForParent,
  updateEnrollmentStatusForParent,
} from "@/server/courses";

const createCourseSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
});

export async function createCourseAction(input: {
  title: string;
}): Promise<{ id: string }> {
  const session = await requireParent();
  const parsed = createCourseSchema.parse(input);
  const created = await createCourseForParent(session.userId, parsed);
  if (!created) {
    throw new Error("Could not create course");
  }

  revalidatePath("/courses");
  revalidatePath("/student/courses");
  revalidatePath("/gradebook");
  revalidatePath("/student/gradebook");
  revalidatePath("/dashboard");
  revalidatePath("/student/dashboard");
  revalidatePath("/profile");
  return created;
}

const isoDateOrNull = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
  .nullable();

const updateCourseSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().trim().min(1, "Title is required").max(200),
  studentUserId: z.string().uuid("Select a student").nullable(),
  gradeScale: z
    .enum(COURSE_GRADE_SCALES.map((s) => s.value) as [string, ...string[]])
    .optional(),
  dailyOrder: z.number().int().min(1).max(20).optional(),
  color: z
    .enum(COURSE_COLORS.map((c) => c.value) as [string, ...string[]])
    .optional(),
  changeScheduleAfterStarting: z.boolean().optional(),
  startDate: isoDateOrNull.optional(),
  scheduleType: z
    .enum(SCHEDULE_TYPES.map((s) => s.value) as [string, ...string[]])
    .optional(),
  scheduleDays: z.array(z.enum(WEEKDAYS)).optional(),
  lessonsPerDay: z.number().int().min(1).max(10).optional(),
  reportPeriodType: z
    .enum(REPORT_PERIOD_TYPES.map((r) => r.value) as [string, ...string[]])
    .optional(),
  manuallyManageDates: z.boolean().optional(),
  reportPeriodEndDates: z
    .array(
      z.union([
        z.literal(""),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date"),
      ]),
    )
    .max(6)
    .optional(),
  productExpiresAt: isoDateOrNull.optional(),
});

export async function updateCourseAction(input: {
  courseId: string;
  title: string;
  studentUserId: string | null;
  gradeScale?: "10-point" | "7-point";
  dailyOrder?: number;
  color?: string;
  changeScheduleAfterStarting?: boolean;
  startDate?: string | null;
  scheduleType?: string;
  scheduleDays?: Weekday[];
  lessonsPerDay?: number;
  reportPeriodType?: string;
  manuallyManageDates?: boolean;
  reportPeriodEndDates?: string[];
  productExpiresAt?: string | null;
}): Promise<void> {
  const session = await requireParent();
  const parsed = updateCourseSchema.parse(input);
  const ok = await updateCourseForParent(session.userId, parsed.courseId, {
    title: parsed.title,
    studentUserId: parsed.studentUserId,
    gradeScale: parsed.gradeScale as "10-point" | "7-point" | undefined,
    dailyOrder: parsed.dailyOrder,
    color: parsed.color,
    changeScheduleAfterStarting: parsed.changeScheduleAfterStarting,
    startDate: parsed.startDate,
    scheduleType: parsed.scheduleType,
    scheduleDays: parsed.scheduleDays,
    lessonsPerDay: parsed.lessonsPerDay,
    reportPeriodType: parsed.reportPeriodType,
    manuallyManageDates: parsed.manuallyManageDates,
    reportPeriodEndDates: parsed.reportPeriodEndDates,
    productExpiresAt: parsed.productExpiresAt,
  });
  if (!ok) {
    throw new Error("Course or student not found");
  }

  revalidatePath(`/courses/${parsed.courseId}`);
  revalidatePath(`/courses/planner/${parsed.courseId}`);
  revalidatePath(`/student/courses/${parsed.courseId}`);
  revalidatePath("/courses");
  revalidatePath("/student/courses");
  revalidatePath("/gradebook");
  revalidatePath(`/gradebook/${parsed.courseId}`);
  revalidatePath("/student/gradebook");
  revalidatePath("/calendar");
  revalidatePath("/student/calendar");
  revalidatePath("/dashboard");
  revalidatePath("/student/dashboard");
}

const plannerUpdateSchema = z.object({
  courseId: z.string().uuid(),
  enrollmentId: z.string().uuid().optional().nullable(),
  updates: z.array(
    z.object({
      lessonId: z.string().uuid(),
      dueDate: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
        .nullable(),
      skipped: z.boolean(),
    }),
  ),
});

export async function saveCoursePlanAction(input: {
  courseId: string;
  enrollmentId?: string | null;
  updates: Array<{
    lessonId: string;
    dueDate: string | null;
    skipped: boolean;
  }>;
}): Promise<{ updatedCount: number }> {
  const session = await requireParent();
  const parsed = plannerUpdateSchema.parse(input);
  const result = await saveCoursePlanForParent(
    session.userId,
    parsed.courseId,
    parsed.updates,
    parsed.enrollmentId,
  );

  revalidatePath(`/courses/${parsed.courseId}`);
  revalidatePath(`/courses/planner/${parsed.courseId}`);
  revalidatePath(`/student/courses/${parsed.courseId}`);
  revalidatePath("/calendar");
  revalidatePath("/student/calendar");
  revalidatePath("/assignments");
  revalidatePath("/dashboard");
  return result;
}

const enrollSchema = z.object({
  courseId: z.string().uuid(),
  studentUserId: z.string().uuid("Select a student"),
  schoolYearId: z.string().uuid("Select a school year"),
});

export async function enrollStudentInCourseAction(input: {
  courseId: string;
  studentUserId: string;
  schoolYearId: string;
}): Promise<{ id: string }> {
  const session = await requireParent();
  const parsed = enrollSchema.parse(input);
  const created = await enrollStudentInCourseForParent(session.userId, parsed);
  if (!created) {
    throw new Error("Course, student, or school year not found");
  }

  revalidatePath(`/courses/${parsed.courseId}`);
  revalidatePath(`/courses/planner/${parsed.courseId}`);
  revalidatePath("/courses");
  revalidatePath("/student/courses");
  revalidatePath("/gradebook");
  revalidatePath(`/gradebook/${parsed.courseId}`);
  revalidatePath("/student/gradebook");
  revalidatePath("/calendar");
  revalidatePath("/student/calendar");
  revalidatePath("/dashboard");
  revalidatePath("/student/dashboard");
  return created;
}

export async function updateEnrollmentStatusAction(input: {
  enrollmentId: string;
  courseId: string;
  status: "active" | "completed" | "unassigned";
}): Promise<void> {
  const session = await requireParent();
  const ok = await updateEnrollmentStatusForParent(
    session.userId,
    z.string().uuid().parse(input.enrollmentId),
    input.status,
  );
  if (!ok) throw new Error("Enrollment not found");

  revalidatePath(`/courses/${input.courseId}`);
  revalidatePath("/courses");
  revalidatePath("/student/courses");
  revalidatePath("/dashboard");
}

export async function removeEnrollmentAction(input: {
  enrollmentId: string;
  courseId: string;
}): Promise<void> {
  const session = await requireParent();
  const ok = await removeEnrollmentForParent(
    session.userId,
    z.string().uuid().parse(input.enrollmentId),
  );
  if (!ok) throw new Error("Enrollment not found");

  revalidatePath(`/courses/${input.courseId}`);
  revalidatePath(`/courses/planner/${input.courseId}`);
  revalidatePath("/courses");
  revalidatePath("/student/courses");
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
}

export async function updateCourseStatusAction(
  courseId: string,
  status: "active" | "completed" | "unassigned",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const ok = await updateCourseStatusForParent(session.userId, courseId, status);
  if (!ok) return { ok: false, error: "Course not found" };

  revalidatePath(`/courses/${courseId}`);
  revalidatePath("/courses");
  revalidatePath("/student/courses");
  revalidatePath("/dashboard");
  return { ok: true };
}
