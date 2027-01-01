"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent, requireStudent } from "@/auth/session";
import { db } from "@/db/client";
import {
  courses,
  lessonHelpRequests,
  lessons,
  readingLogs,
  studySessions,
} from "@/db/schema";
import { formatISODate } from "@/domain/calendar";
import { householdIdForParent, loadUserContext } from "@/server/auth-context";

const logSessionSchema = z.object({
  courseId: z.string().uuid().nullable().optional(),
  lessonId: z.string().uuid().nullable().optional(),
  label: z.string().trim().min(1, "Session label is required").max(160),
  mode: z.enum(["focus", "reading"]),
  durationMinutes: z.number().int().min(1).max(480),
  sessionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

const requestHelpSchema = z.object({
  courseId: z.string().uuid().nullable().optional(),
  lessonId: z.string().uuid().nullable().optional(),
  message: z.string().trim().min(2, "Describe where you are stuck").max(600),
});

const resolveHelpSchema = z.object({
  requestId: z.string().uuid(),
  parentReply: z.string().trim().max(600).nullable().optional(),
});

export async function logStudySessionAction(input: {
  courseId?: string | null;
  lessonId?: string | null;
  label: string;
  mode: "focus" | "reading";
  durationMinutes: number;
  sessionDate?: string;
}): Promise<{ ok: true; durationMinutes: number } | { ok: false; error: string }> {
  const session = await requireStudent();
  const parsed = logSessionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid study session",
    };
  }

  const ctx = await loadUserContext(session.userId);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  const sessionDate = parsed.data.sessionDate ?? formatISODate(new Date());

  await db.transaction(async (tx) => {
    await tx.insert(studySessions).values({
      householdId: ctx.householdId,
      studentUserId: ctx.id,
      courseId: parsed.data.courseId ?? null,
      lessonId: parsed.data.lessonId ?? null,
      label: parsed.data.label,
      mode: parsed.data.mode,
      durationMinutes: parsed.data.durationMinutes,
      sessionDate,
    });

    if (parsed.data.mode === "reading") {
      await tx.insert(readingLogs).values({
        householdId: ctx.householdId,
        studentUserId: ctx.id,
        title: parsed.data.label,
        author: null,
        pages: 0,
        minutesRead: parsed.data.durationMinutes,
        dateFinished: sessionDate,
        notes: "Logged via Student Focus Timer",
      });
    }
  });

  revalidatePath("/student/today");
  revalidatePath("/student/dashboard");
  revalidatePath("/logs");
  revalidatePath("/attendance");
  revalidatePath("/dashboard");
  return { ok: true, durationMinutes: parsed.data.durationMinutes };
}

export async function requestLessonHelpAction(input: {
  courseId?: string | null;
  lessonId?: string | null;
  message: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireStudent();
  const parsed = requestHelpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please describe your question",
    };
  }

  const ctx = await loadUserContext(session.userId);
  if (!ctx) return { ok: false, error: "Unauthorized" };

  let courseId = parsed.data.courseId ?? null;
  const lessonId = parsed.data.lessonId ?? null;

  if (lessonId) {
    const [lessonRow] = await db
      .select({ id: lessons.id, courseId: lessons.courseId })
      .from(lessons)
      .innerJoin(courses, eq(lessons.courseId, courses.id))
      .where(
        and(eq(lessons.id, lessonId), eq(courses.householdId, ctx.householdId)),
      )
      .limit(1);
    if (!lessonRow) return { ok: false, error: "Lesson not found" };
    courseId = lessonRow.courseId;
  } else if (courseId) {
    const [courseRow] = await db
      .select({ id: courses.id })
      .from(courses)
      .where(
        and(eq(courses.id, courseId), eq(courses.householdId, ctx.householdId)),
      )
      .limit(1);
    if (!courseRow) return { ok: false, error: "Course not found" };
  }

  await db.insert(lessonHelpRequests).values({
    householdId: ctx.householdId,
    studentUserId: ctx.id,
    courseId,
    lessonId,
    message: parsed.data.message,
    status: "open",
  });

  revalidatePath("/student/today");
  revalidatePath("/dashboard");
  revalidatePath("/alerts");
  if (courseId && lessonId) {
    revalidatePath(`/courses/${courseId}/${lessonId}`);
  }
  return { ok: true };
}

export async function resolveLessonHelpAction(input: {
  requestId: string;
  parentReply?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = resolveHelpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid request",
    };
  }

  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const reply = parsed.data.parentReply?.trim()
    ? parsed.data.parentReply.trim()
    : null;

  await db
    .update(lessonHelpRequests)
    .set({
      status: "resolved",
      parentReply: reply,
      resolvedAt: new Date(),
    })
    .where(
      and(
        eq(lessonHelpRequests.id, parsed.data.requestId),
        eq(lessonHelpRequests.householdId, householdId),
      ),
    );

  revalidatePath("/dashboard");
  revalidatePath("/alerts");
  revalidatePath("/student/today");
  return { ok: true };
}
