"use server";

import { z } from "zod";
import { requireParent } from "@/auth/session";
import {
  revalidateCourseListSurfaces,
  revalidateCourseSurfaces,
} from "@/server/revalidate";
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
  color: z
    .enum(COURSE_COLORS.map((c) => c.value) as [string, ...string[]])
    .optional(),
  gradeScale: z
    .enum(COURSE_GRADE_SCALES.map((s) => s.value) as [string, ...string[]])
    .optional(),
});

export async function createCourseAction(input: {
  title: string;
  color?: string;
  gradeScale?: "10-point" | "7-point";
}): Promise<{ id: string }> {
  const session = await requireParent();
  const parsed = createCourseSchema.parse(input);
  const created = await createCourseForParent(session.userId, {
    title: parsed.title,
    color: parsed.color,
    gradeScale: parsed.gradeScale as "10-point" | "7-point" | undefined,
  });
  if (!created) {
    throw new Error("Could not create course");
  }

  revalidateCourseListSurfaces();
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

  revalidateCourseSurfaces(parsed.courseId, {
    includePlanner: true,
    includeGradebook: true,
    includeCalendar: true,
    includeStudentDashboard: true,
  });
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

  revalidateCourseSurfaces(parsed.courseId, {
    includePlanner: true,
    includeCalendar: true,
    includeAssignments: true,
  });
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

  revalidateCourseSurfaces(parsed.courseId, {
    includePlanner: true,
    includeGradebook: true,
    includeCalendar: true,
    includeStudentDashboard: true,
  });
  return created;
}

const courseStatusSchema = z.enum(["active", "completed", "unassigned"]);
const updateEnrollmentStatusSchema = z.object({
  enrollmentId: z.string().uuid(),
  courseId: z.string().uuid(),
  status: courseStatusSchema,
});
const removeEnrollmentSchema = z.object({
  enrollmentId: z.string().uuid(),
  courseId: z.string().uuid(),
});
const courseIdSchema = z.string().uuid();

export async function updateEnrollmentStatusAction(input: {
  enrollmentId: string;
  courseId: string;
  status: "active" | "completed" | "unassigned";
}): Promise<void> {
  const session = await requireParent();
  const parsed = updateEnrollmentStatusSchema.parse(input);
  const ok = await updateEnrollmentStatusForParent(
    session.userId,
    parsed.enrollmentId,
    parsed.status,
  );
  if (!ok) throw new Error("Enrollment not found");

  revalidateCourseSurfaces(parsed.courseId);
}

export async function removeEnrollmentAction(input: {
  enrollmentId: string;
  courseId: string;
}): Promise<void> {
  const session = await requireParent();
  const parsed = removeEnrollmentSchema.parse(input);
  const ok = await removeEnrollmentForParent(
    session.userId,
    parsed.enrollmentId,
  );
  if (!ok) throw new Error("Enrollment not found");

  revalidateCourseSurfaces(parsed.courseId, {
    includePlanner: true,
    includeCalendar: true,
  });
}

export async function updateCourseStatusAction(
  courseId: string,
  status: "active" | "completed" | "unassigned",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsedCourseId = courseIdSchema.safeParse(courseId);
  const parsedStatus = courseStatusSchema.safeParse(status);
  if (!parsedCourseId.success || !parsedStatus.success) {
    return { ok: false, error: "Invalid course status update" };
  }

  const ok = await updateCourseStatusForParent(
    session.userId,
    parsedCourseId.data,
    parsedStatus.data,
  );
  if (!ok) return { ok: false, error: "Course not found" };

  revalidateCourseSurfaces(parsedCourseId.data);
  return { ok: true };
}
