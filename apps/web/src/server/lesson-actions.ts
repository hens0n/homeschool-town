"use server";

import { z } from "zod";
import { requireParent, requireStudent } from "@/auth/session";
import { revalidateCourseSurfaces } from "@/server/revalidate";
import {
  completeAllAssignmentsOnLesson,
  createAssignmentForLesson,
  createLessonForParent,
  deleteAssignmentForParent,
  deleteLessonForParent,
  setLessonSkippedState,
  toggleStudentTaskCompletion,
  updateAssignmentForParent,
  updateLessonForParent,
} from "@/server/courses";

const updateLessonSchema = z.object({
  courseId: z.string().uuid(),
  lessonId: z.string().uuid(),
  title: z.string().trim().min(1, "Title is required").max(200),
  dueDate: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Invalid date"),
  overview: z.string().max(10000),
});

export async function updateLessonAction(input: {
  courseId: string;
  lessonId: string;
  title: string;
  dueDate: string;
  overview: string;
}): Promise<void> {
  const session = await requireParent();
  const parsed = updateLessonSchema.parse(input);
  const overview = parsed.overview.trim();

  const updated = await updateLessonForParent(
    session.userId,
    parsed.courseId,
    parsed.lessonId,
    {
      title: parsed.title,
      dueDate: parsed.dueDate === "" ? null : parsed.dueDate,
      overview: overview === "" ? null : overview,
    },
  );

  if (!updated) {
    throw new Error("Lesson not found");
  }

  revalidateCourseSurfaces(parsed.courseId, {
    lessonIds: [parsed.lessonId],
    includeCalendar: true,
    includeReports: true,
  });
}

const createAssignmentSchema = z.object({
  courseId: z.string().uuid(),
  lessonId: z.string().uuid(),
  title: z.string().trim().min(1, "Title is required").max(200),
  flow: z.enum(["EcontentTask", "OnlineAssessment", "Other"]),
  weightCategory: z.string().trim().max(100).nullable().optional(),
});

export async function createLessonAssignmentAction(input: {
  courseId: string;
  lessonId: string;
  title: string;
  flow: "EcontentTask" | "OnlineAssessment" | "Other";
  weightCategory?: string | null;
}): Promise<{ assignmentId: string; takingId: string | null }> {
  const session = await requireParent();
  const parsed = createAssignmentSchema.parse(input);

  const created = await createAssignmentForLesson(
    session.userId,
    parsed.courseId,
    parsed.lessonId,
    {
      title: parsed.title,
      flow: parsed.flow,
      weightCategory: parsed.weightCategory ?? null,
    },
  );

  if (!created) {
    throw new Error("Lesson not found");
  }

  revalidateCourseSurfaces(parsed.courseId, {
    lessonIds: [parsed.lessonId],
    includeAssignments: true,
    includeGradebook: true,
    includeStudentDashboard: true,
    includeReports: true,
  });

  return created;
}

const createLessonSchema = z.object({
  courseId: z.string().uuid(),
  title: z.string().trim().min(1, "Title is required").max(200),
  dueDate: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Invalid date"),
  overview: z.string().max(10000),
});

export async function createLessonAction(input: {
  courseId: string;
  title: string;
  dueDate: string;
  overview: string;
}): Promise<{ id: string }> {
  const session = await requireParent();
  const parsed = createLessonSchema.parse(input);
  const overview = parsed.overview.trim();

  const created = await createLessonForParent(session.userId, parsed.courseId, {
    title: parsed.title,
    dueDate: parsed.dueDate === "" ? null : parsed.dueDate,
    overview: overview === "" ? null : overview,
  });

  if (!created) {
    throw new Error("Course not found");
  }

  revalidateCourseSurfaces(parsed.courseId, {
    includeCalendar: true,
    includeStudentDashboard: true,
    includeReports: true,
  });
  return created;
}

const updateAssignmentSchema = z.object({
  courseId: z.string().uuid(),
  lessonId: z.string().uuid(),
  assignmentId: z.string().uuid(),
  title: z.string().trim().min(1, "Assignment title is required").max(200),
  gradebookTitle: z.string().max(200).optional(),
  sortOrder: z.number().int().min(1).max(10000).optional(),
  expectedDurationSeconds: z
    .number()
    .int()
    .min(0)
    .max(600000)
    .nullable()
    .optional(),
  flow: z.enum(["EcontentTask", "OnlineAssessment", "Other"]),
  weightCategory: z.string().trim().max(100).nullable().optional(),
  targetLessonId: z.string().uuid().optional(),
  completedDate: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Invalid date")
    .optional(),
  updateAllCompletedInLesson: z.boolean().optional(),
});

export async function updateLessonAssignmentAction(input: {
  courseId: string;
  lessonId: string;
  assignmentId: string;
  title: string;
  gradebookTitle?: string;
  sortOrder?: number;
  expectedDurationSeconds?: number | null;
  flow: "EcontentTask" | "OnlineAssessment" | "Other";
  weightCategory?: string | null;
  targetLessonId?: string;
  completedDate?: string;
  updateAllCompletedInLesson?: boolean;
}): Promise<void> {
  const session = await requireParent();
  const parsed = updateAssignmentSchema.parse(input);
  const targetLessonId = parsed.targetLessonId ?? parsed.lessonId;
  const completedDate =
    parsed.completedDate === undefined
      ? undefined
      : parsed.completedDate === ""
        ? null
        : parsed.completedDate;

  const ok = await updateAssignmentForParent(
    session.userId,
    parsed.courseId,
    parsed.lessonId,
    parsed.assignmentId,
    {
      title: parsed.title,
      gradebookTitle: parsed.gradebookTitle,
      sortOrder: parsed.sortOrder,
      expectedDurationSeconds: parsed.expectedDurationSeconds,
      flow: parsed.flow,
      weightCategory: parsed.weightCategory,
      targetLessonId,
      completedDate,
      updateAllCompletedInLesson: parsed.updateAllCompletedInLesson ?? false,
    },
  );
  if (!ok) throw new Error("Assignment not found");

  revalidateCourseSurfaces(parsed.courseId, {
    lessonIds: [parsed.lessonId, targetLessonId],
    includeAssignments: true,
    includeGradebook: true,
    includeStudentDashboard: true,
    includeReports: true,
  });
}

export async function deleteLessonAssignmentAction(input: {
  courseId: string;
  lessonId: string;
  assignmentId: string;
}): Promise<void> {
  const session = await requireParent();
  const parsed = z
    .object({
      courseId: z.string().uuid(),
      lessonId: z.string().uuid(),
      assignmentId: z.string().uuid(),
    })
    .parse(input);

  const ok = await deleteAssignmentForParent(
    session.userId,
    parsed.courseId,
    parsed.lessonId,
    parsed.assignmentId,
  );
  if (!ok) throw new Error("Assignment not found");

  revalidateCourseSurfaces(parsed.courseId, {
    lessonIds: [parsed.lessonId],
    includeAssignments: true,
    includeGradebook: true,
    includeStudentDashboard: true,
  });
}

export async function deleteLessonAction(input: {
  courseId: string;
  lessonId: string;
}): Promise<void> {
  const session = await requireParent();
  const parsed = z
    .object({
      courseId: z.string().uuid(),
      lessonId: z.string().uuid(),
    })
    .parse(input);

  const ok = await deleteLessonForParent(
    session.userId,
    parsed.courseId,
    parsed.lessonId,
  );
  if (!ok) throw new Error("Lesson not found");

  revalidateCourseSurfaces(parsed.courseId, {
    includeCalendar: true,
    includeAssignments: true,
    includeStudentDashboard: true,
    includeReports: true,
  });
}

export async function toggleStudentTaskAction(input: {
  courseId: string;
  lessonId: string;
  takingId: string;
  completed: boolean;
}): Promise<void> {
  const session = await requireStudent();
  const parsed = z
    .object({
      courseId: z.string().uuid(),
      lessonId: z.string().uuid(),
      takingId: z.string().uuid(),
      completed: z.boolean(),
    })
    .parse(input);

  const ok = await toggleStudentTaskCompletion(
    session.userId,
    parsed.takingId,
    parsed.completed,
  );
  if (!ok) throw new Error("Task not found");

  revalidateCourseSurfaces(parsed.courseId, {
    lessonIds: [parsed.lessonId],
    includeAssignments: true,
    includeStudentDashboard: true,
  });
}

export async function completeLessonAssignmentsAction(
  courseId: string,
  lessonId: string,
): Promise<{ updatedCount: number }> {
  const session = await requireParent();
  const parsed = z
    .object({
      courseId: z.string().uuid(),
      lessonId: z.string().uuid(),
    })
    .parse({ courseId, lessonId });

  const result = await completeAllAssignmentsOnLesson(
    session.userId,
    parsed.courseId,
    parsed.lessonId,
  );
  revalidateCourseSurfaces(parsed.courseId, {
    lessonIds: [parsed.lessonId],
    includeAssignments: true,
    includeStudentDashboard: true,
  });
  return result;
}

export async function toggleLessonSkippedAction(
  courseId: string,
  lessonId: string,
  skip: boolean,
): Promise<{ updatedCount: number }> {
  const session = await requireParent();
  const parsed = z
    .object({
      courseId: z.string().uuid(),
      lessonId: z.string().uuid(),
      skip: z.boolean(),
    })
    .parse({ courseId, lessonId, skip });

  const result = await setLessonSkippedState(
    session.userId,
    parsed.courseId,
    parsed.lessonId,
    parsed.skip,
  );
  revalidateCourseSurfaces(parsed.courseId, {
    lessonIds: [parsed.lessonId],
    includeCalendar: true,
    includeAssignments: true,
  });
  return result;
}
