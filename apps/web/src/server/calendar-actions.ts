"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { readSession, requireParent } from "@/auth/session";
import {
  createCalendarEventForUser,
  deleteCalendarEventForUser,
  dragRescheduleLessonForParent,
  moveLessonDateForParent,
  moveLessonNextDayForParent,
  rescheduleLessonsForParent,
  setLessonSkippedForParent,
  updateCalendarEventForUser,
  type RescheduleInput,
} from "@/server/calendar";
import { undoLastCalendarOperationForParent } from "@/server/calendar-undo";
import { revalidateCalendarSurfaces } from "@/server/revalidate";

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date");

const createEventSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  eventDate: isoDateSchema,
  studentUserId: z.string().uuid().nullable().optional(),
  color: z.enum(["indigo", "emerald", "amber", "rose"]).optional(),
  recurrence: z.enum(["never", "daily", "weekly"]).optional(),
  shiftLessons: z.boolean().optional(),
});

export async function createCalendarEventAction(input: {
  title: string;
  eventDate: string;
  studentUserId?: string | null;
  color?: "indigo" | "emerald" | "amber" | "rose";
  recurrence?: "never" | "daily" | "weekly";
  shiftLessons?: boolean;
}): Promise<{ id: string }> {
  const session = await readSession();
  if (!session) {
    redirect("/auth");
  }

  const parsed = createEventSchema.parse(input);
  const created = await createCalendarEventForUser(session.userId, {
    title: parsed.title,
    eventDate: parsed.eventDate,
    studentUserId: parsed.studentUserId ?? null,
    color: parsed.color,
    recurrence: parsed.recurrence,
    shiftLessons: parsed.shiftLessons,
  });

  revalidateCalendarSurfaces();
  return created;
}

export async function undoLastCalendarOperationAction(): Promise<
  | { ok: true; undoneLabel: string; restoredCount: number }
  | { ok: false; error: string }
> {
  const session = await requireParent();
  const res = await undoLastCalendarOperationForParent(session.userId);
  if (!res) {
    return { ok: false, error: "Nothing to undo." };
  }
  revalidateCalendarSurfaces();
  return { ok: true, ...res };
}

export async function updateCalendarEventAction(input: {
  eventId: string;
  title: string;
  eventDate: string;
  studentUserId?: string | null;
}): Promise<void> {
  const session = await readSession();
  if (!session) redirect("/auth");

  const parsed = createEventSchema
    .extend({ eventId: z.string().uuid() })
    .parse(input);

  const ok = await updateCalendarEventForUser(session.userId, parsed.eventId, {
    title: parsed.title,
    eventDate: parsed.eventDate,
    studentUserId: parsed.studentUserId ?? null,
  });
  if (!ok) throw new Error("Event not found");

  revalidateCalendarSurfaces();
}

export async function deleteCalendarEventAction(
  eventId: string,
): Promise<void> {
  const session = await readSession();
  if (!session) redirect("/auth");

  const id = z.string().uuid().parse(eventId);
  const ok = await deleteCalendarEventForUser(session.userId, id);
  if (!ok) throw new Error("Event not found");

  revalidateCalendarSurfaces();
}

export async function moveLessonNextDayAction(
  lessonId: string,
): Promise<{ dueDate: string }> {
  const session = await requireParent();
  const id = z.string().uuid().parse(lessonId);
  const result = await moveLessonNextDayForParent(session.userId, id);
  revalidateCalendarSurfaces();
  return result;
}

export async function rescheduleLessonDateAction(input: {
  lessonId: string;
  dueDate: string;
}): Promise<{ dueDate: string }> {
  const session = await requireParent();
  const parsed = z
    .object({
      lessonId: z.string().uuid(),
      dueDate: isoDateSchema,
    })
    .parse(input);
  const result = await moveLessonDateForParent(
    session.userId,
    parsed.lessonId,
    parsed.dueDate,
  );
  revalidateCalendarSurfaces();
  return result;
}

export async function dragRescheduleLessonAction(input: {
  lessonId: string;
  targetDate: string;
  cascadeCourse: boolean;
}): Promise<{ dueDate: string; updatedCount: number }> {
  const session = await requireParent();
  const parsed = z
    .object({
      lessonId: z.string().uuid(),
      targetDate: isoDateSchema,
      cascadeCourse: z.boolean(),
    })
    .parse(input);
  const result = await dragRescheduleLessonForParent(session.userId, parsed);
  revalidateCalendarSurfaces();
  return result;
}

export async function setLessonSkippedAction(input: {
  lessonId: string;
  skipped: boolean;
}): Promise<{ updatedCount: number }> {
  const session = await requireParent();
  const parsed = z
    .object({
      lessonId: z.string().uuid(),
      skipped: z.boolean(),
    })
    .parse(input);
  const result = await setLessonSkippedForParent(
    session.userId,
    parsed.lessonId,
    parsed.skipped,
  );
  revalidateCalendarSurfaces();
  return result;
}

const rescheduleSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("catch_up"),
    studentUserId: z.string().uuid(),
    targetDate: isoDateSchema,
  }),
  z.object({
    mode: z.literal("shift_early"),
    studentUserId: z.string().uuid(),
    courseIds: z.array(z.string().uuid()).min(1),
    targetDate: isoDateSchema,
  }),
  z.object({
    mode: z.literal("non_school_day"),
    studentUserId: z.string().uuid(),
    courseIds: z.array(z.string().uuid()).min(1),
    fromDate: isoDateSchema,
    toDate: isoDateSchema,
  }),
  z.object({
    mode: z.literal("shift_course"),
    studentUserId: z.string().uuid(),
    courseId: z.string().uuid(),
    startDate: isoDateSchema,
    destinationDate: isoDateSchema,
  }),
]);

export async function rescheduleToolsAction(
  input: RescheduleInput,
): Promise<{ updatedCount: number }> {
  const session = await requireParent();
  const parsed = rescheduleSchema.parse(input);
  const result = await rescheduleLessonsForParent(session.userId, parsed);
  revalidateCalendarSurfaces();
  return result;
}
