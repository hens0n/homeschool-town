import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  calendarEvents,
  lessonSchedules,
  lessons,
  users,
} from "@/db/schema";
import { shiftISODate } from "@/domain/calendar-reschedule";
import {
  recordCalendarOperation,
  type LessonDateSnapshot,
} from "@/server/calendar-undo";
import { resolveHouseholdCourseStudents } from "@/server/course-enrollments";

export async function createCalendarEventForUser(
  userId: string,
  input: {
    title: string;
    eventDate: string;
    studentUserId?: string | null;
    color?: string;
    recurrence?: "never" | "daily" | "weekly";
    shiftLessons?: boolean;
  },
): Promise<{ id: string }> {
  const [user] = await db
    .select({
      id: users.id,
      role: users.role,
      householdId: users.householdId,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) throw new Error("User not found");

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  let assignedStudentId: string | null = null;
  if (user.role === "student") {
    assignedStudentId = user.id;
  } else if (input.studentUserId) {
    const [student] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, input.studentUserId),
          eq(users.householdId, user.householdId),
          eq(users.role, "student"),
        ),
      )
      .limit(1);
    assignedStudentId = student?.id ?? null;
  }

  const color = input.color ?? "indigo";
  const recurrence = input.recurrence ?? "never";

  const dates: string[] = [input.eventDate];
  if (recurrence === "daily") {
    for (let i = 1; i < 5; i++) {
      dates.push(shiftISODate(input.eventDate, i));
    }
  } else if (recurrence === "weekly") {
    for (let i = 1; i < 4; i++) {
      dates.push(shiftISODate(input.eventDate, i * 7));
    }
  }

  const inserted = await db
    .insert(calendarEvents)
    .values(
      dates.map((d) => ({
        householdId: user.householdId,
        studentUserId: assignedStudentId,
        title,
        eventDate: d,
        color,
        recurrence,
      })),
    )
    .returning({ id: calendarEvents.id });

  if (input.shiftLessons && user.role === "parent") {
    const entries = await resolveHouseholdCourseStudents(user.householdId, {
      studentUserId: assignedStudentId,
    });
    const enrollmentIds = entries
      .map((e) => e.enrollmentId)
      .filter((id): id is string => id !== null);
    const legacyCourseIds = [
      ...new Set(
        entries.filter((e) => e.source === "legacy").map((e) => e.courseId),
      ),
    ];

    const [schedAffected, legacyAffected] = await Promise.all([
      enrollmentIds.length > 0
        ? db
            .select({
              scheduleId: lessonSchedules.id,
              lessonId: lessonSchedules.lessonId,
              dueDate: lessonSchedules.dueDate,
              lessonDueDate: lessons.dueDate,
            })
            .from(lessonSchedules)
            .innerJoin(lessons, eq(lessonSchedules.lessonId, lessons.id))
            .where(
              and(
                inArray(lessonSchedules.enrollmentId, enrollmentIds),
                eq(lessonSchedules.dueDate, input.eventDate),
              ),
            )
        : Promise.resolve([]),
      legacyCourseIds.length > 0
        ? db
            .select({ id: lessons.id, dueDate: lessons.dueDate })
            .from(lessons)
            .where(
              and(
                inArray(lessons.courseId, legacyCourseIds),
                eq(lessons.dueDate, input.eventDate),
              ),
            )
        : Promise.resolve([]),
    ]);

    const snapshot: LessonDateSnapshot[] = [
      ...schedAffected.map((row) => ({
        lessonId: row.lessonId,
        scheduleId: row.scheduleId,
        previousDueDate: row.dueDate,
        previousLessonDueDate: row.lessonDueDate,
      })),
      ...legacyAffected.map((l) => ({
        lessonId: l.id,
        previousDueDate: l.dueDate,
      })),
    ];

    if (snapshot.length > 0) {
      await recordCalendarOperation(
        user.householdId,
        `Shift lessons for "${title}"`,
        snapshot,
      );
      const nextDate = shiftISODate(input.eventDate, 1);

      await db.transaction(async (tx) => {
        if (schedAffected.length > 0) {
          await tx
            .update(lessonSchedules)
            .set({ dueDate: nextDate })
            .where(
              inArray(
                lessonSchedules.id,
                schedAffected.map((r) => r.scheduleId),
              ),
            );
          const schedLessonIds = [
            ...new Set(schedAffected.map((r) => r.lessonId)),
          ];
          const allSchedCounts = await tx
            .select({ lessonId: lessonSchedules.lessonId })
            .from(lessonSchedules)
            .where(inArray(lessonSchedules.lessonId, schedLessonIds));
          const countByLesson = new Map<string, number>();
          for (const s of allSchedCounts) {
            countByLesson.set(
              s.lessonId,
              (countByLesson.get(s.lessonId) ?? 0) + 1,
            );
          }
          const singleIds = schedLessonIds.filter(
            (id) => (countByLesson.get(id) ?? 0) <= 1,
          );
          if (singleIds.length > 0) {
            await tx
              .update(lessons)
              .set({ dueDate: nextDate })
              .where(inArray(lessons.id, singleIds));
          }
        }
        if (legacyAffected.length > 0) {
          await tx
            .update(lessons)
            .set({ dueDate: nextDate })
            .where(
              inArray(
                lessons.id,
                legacyAffected.map((l) => l.id),
              ),
            );
        }
      });
    }
  }

  return { id: inserted[0].id };
}

export async function updateCalendarEventForUser(
  userId: string,
  eventId: string,
  input: {
    title: string;
    eventDate: string;
    studentUserId?: string | null;
  },
): Promise<boolean> {
  const [user] = await db
    .select({
      id: users.id,
      role: users.role,
      householdId: users.householdId,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return false;

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const where =
    user.role === "student"
      ? and(
          eq(calendarEvents.id, eventId),
          eq(calendarEvents.householdId, user.householdId),
          eq(calendarEvents.studentUserId, user.id),
        )
      : and(
          eq(calendarEvents.id, eventId),
          eq(calendarEvents.householdId, user.householdId),
        );

  let assignedStudentId: string | null =
    user.role === "student" ? user.id : null;
  if (user.role === "parent" && input.studentUserId) {
    const [student] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, input.studentUserId),
          eq(users.householdId, user.householdId),
          eq(users.role, "student"),
        ),
      )
      .limit(1);
    assignedStudentId = student?.id ?? null;
  }

  const updated = await db
    .update(calendarEvents)
    .set({
      title,
      eventDate: input.eventDate,
      studentUserId: assignedStudentId,
    })
    .where(where)
    .returning({ id: calendarEvents.id });

  return updated.length > 0;
}

export async function deleteCalendarEventForUser(
  userId: string,
  eventId: string,
): Promise<boolean> {
  const [user] = await db
    .select({
      id: users.id,
      role: users.role,
      householdId: users.householdId,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) return false;

  const where =
    user.role === "student"
      ? and(
          eq(calendarEvents.id, eventId),
          eq(calendarEvents.householdId, user.householdId),
          eq(calendarEvents.studentUserId, user.id),
        )
      : and(
          eq(calendarEvents.id, eventId),
          eq(calendarEvents.householdId, user.householdId),
        );

  const deleted = await db
    .delete(calendarEvents)
    .where(where)
    .returning({ id: calendarEvents.id });

  return deleted.length > 0;
}
