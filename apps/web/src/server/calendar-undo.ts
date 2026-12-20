import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  calendarOperations,
  courseEnrollments,
  courses,
  lessonSchedules,
  lessons,
  users,
} from "@/db/schema";

export type LessonDateSnapshot = {
  lessonId: string;
  previousDueDate: string | null;
  scheduleId?: string | null;
  previousLessonDueDate?: string | null;
};

export type LastCalendarOperation = {
  id: string;
  label: string;
};

export async function recordCalendarOperation(
  householdId: string,
  label: string,
  snapshot: LessonDateSnapshot[],
): Promise<void> {
  if (snapshot.length === 0) return;
  await db.insert(calendarOperations).values({
    householdId,
    label,
    snapshotJson: JSON.stringify(snapshot),
  });
}

export async function getLastCalendarOperationForParent(
  parentUserId: string,
): Promise<LastCalendarOperation | null> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  if (!parent || parent.role !== "parent") return null;

  const [row] = await db
    .select({ id: calendarOperations.id, label: calendarOperations.label })
    .from(calendarOperations)
    .where(eq(calendarOperations.householdId, parent.householdId))
    .orderBy(desc(calendarOperations.createdAt))
    .limit(1);

  return row ?? null;
}

export async function undoLastCalendarOperationForParent(
  parentUserId: string,
): Promise<{ undoneLabel: string; restoredCount: number } | null> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  if (!parent || parent.role !== "parent") return null;

  const [row] = await db
    .select()
    .from(calendarOperations)
    .where(eq(calendarOperations.householdId, parent.householdId))
    .orderBy(desc(calendarOperations.createdAt))
    .limit(1);

  if (!row) return null;

  let snapshot: LessonDateSnapshot[] = [];
  try {
    const parsed = JSON.parse(row.snapshotJson);
    if (Array.isArray(parsed)) snapshot = parsed;
  } catch {
    snapshot = [];
  }

  const householdCourses = await db
    .select({ id: courses.id })
    .from(courses)
    .where(eq(courses.householdId, parent.householdId));
  const householdCourseIds = householdCourses.map((c) => c.id);

  await db.transaction(async (tx) => {
    if (householdCourseIds.length > 0) {
      const enrollmentRows = await tx
        .select({ id: courseEnrollments.id })
        .from(courseEnrollments)
        .where(inArray(courseEnrollments.courseId, householdCourseIds));
      const householdEnrollmentIds = new Set(enrollmentRows.map((e) => e.id));

      for (const item of snapshot) {
        if (item.scheduleId && householdEnrollmentIds.size > 0) {
          await tx
            .update(lessonSchedules)
            .set({ dueDate: item.previousDueDate })
            .where(
              and(
                eq(lessonSchedules.id, item.scheduleId),
                inArray(lessonSchedules.enrollmentId, [
                  ...householdEnrollmentIds,
                ]),
              ),
            );
          if (item.previousLessonDueDate !== undefined) {
            await tx
              .update(lessons)
              .set({ dueDate: item.previousLessonDueDate })
              .where(
                and(
                  eq(lessons.id, item.lessonId),
                  inArray(lessons.courseId, householdCourseIds),
                ),
              );
          }
        } else {
          await tx
            .update(lessons)
            .set({ dueDate: item.previousDueDate })
            .where(
              and(
                eq(lessons.id, item.lessonId),
                inArray(lessons.courseId, householdCourseIds),
              ),
            );
        }
      }
    }

    await tx
      .delete(calendarOperations)
      .where(eq(calendarOperations.id, row.id));
  });

  return { undoneLabel: row.label, restoredCount: snapshot.length };
}
