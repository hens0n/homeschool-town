import { and, asc, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  lessonSchedules,
  lessons,
} from "@/db/schema";
import { diffISODays, lessonIsSkipped } from "@/domain/calendar";
import {
  computeCatchUpLateLessons,
  computeShiftCompletedEarly,
  computeShiftCourseLessons,
  computeShiftToNonSchoolDay,
  shiftISODate,
  type LessonDateUpdate,
  type ReschedulableLesson,
} from "@/domain/calendar-reschedule";
import { selectTakingIdsForSkipChange } from "@/domain/courses";
import { householdIdForParent } from "@/server/auth-context";
import {
  recordCalendarOperation,
  type LessonDateSnapshot,
} from "@/server/calendar-undo";
import { resolveHouseholdCourseStudents } from "@/server/course-enrollments";
import type { RescheduleInput } from "@/server/calendar/types";

type RescheduleTargetMeta = {
  scheduleId: string | null;
  previousDueDate: string;
  previousLessonDueDate: string | null;
  mirrorLessonDate: boolean;
};

async function verifyLessonInParentHousehold(
  parentUserId: string,
  lessonId: string,
): Promise<{ id: string; dueDate: string | null } | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const [row] = await db
    .select({
      id: lessons.id,
      dueDate: lessons.dueDate,
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(and(eq(lessons.id, lessonId), eq(courses.householdId, householdId)))
    .limit(1);

  return row ?? null;
}

async function updateLessonAndSchedulesDate(
  householdId: string,
  lesson: { id: string; dueDate: string | null },
  dueDate: string,
  label: string,
): Promise<void> {
  const schedRows = await db
    .select({ id: lessonSchedules.id, dueDate: lessonSchedules.dueDate })
    .from(lessonSchedules)
    .where(eq(lessonSchedules.lessonId, lesson.id));

  const snapshot: LessonDateSnapshot[] =
    schedRows.length > 0
      ? schedRows.map((s) => ({
          lessonId: lesson.id,
          scheduleId: s.id,
          previousDueDate: s.dueDate,
          previousLessonDueDate:
            schedRows.length <= 1 ? lesson.dueDate : undefined,
        }))
      : [{ lessonId: lesson.id, previousDueDate: lesson.dueDate }];

  await recordCalendarOperation(householdId, label, snapshot);

  await db.transaction(async (tx) => {
    if (schedRows.length > 0) {
      await tx
        .update(lessonSchedules)
        .set({ dueDate })
        .where(
          inArray(
            lessonSchedules.id,
            schedRows.map((s) => s.id),
          ),
        );
    }
    if (schedRows.length <= 1) {
      await tx
        .update(lessons)
        .set({ dueDate })
        .where(eq(lessons.id, lesson.id));
    }
  });
}

export async function moveLessonDateForParent(
  parentUserId: string,
  lessonId: string,
  dueDate: string,
): Promise<{ dueDate: string }> {
  const householdId = await householdIdForParent(parentUserId);
  const lesson = await verifyLessonInParentHousehold(parentUserId, lessonId);
  if (!lesson || !householdId) throw new Error("Lesson not found");

  await updateLessonAndSchedulesDate(
    householdId,
    lesson,
    dueDate,
    "Reschedule lesson",
  );
  return { dueDate };
}

export async function moveLessonNextDayForParent(
  parentUserId: string,
  lessonId: string,
): Promise<{ dueDate: string }> {
  const householdId = await householdIdForParent(parentUserId);
  const lesson = await verifyLessonInParentHousehold(parentUserId, lessonId);
  if (!lesson || !householdId) throw new Error("Lesson not found");

  const [firstSched] = await db
    .select({ dueDate: lessonSchedules.dueDate })
    .from(lessonSchedules)
    .where(eq(lessonSchedules.lessonId, lesson.id))
    .limit(1);
  const baseDate = firstSched?.dueDate ?? lesson.dueDate;
  if (!baseDate) throw new Error("Lesson not found");

  const nextDate = shiftISODate(baseDate, 1);
  await updateLessonAndSchedulesDate(
    householdId,
    lesson,
    nextDate,
    "Move lesson to next day",
  );
  return { dueDate: nextDate };
}

export async function setLessonSkippedForParent(
  parentUserId: string,
  lessonId: string,
  skipped: boolean,
): Promise<{ updatedCount: number }> {
  const lesson = await verifyLessonInParentHousehold(parentUserId, lessonId);
  if (!lesson) throw new Error("Lesson not found");

  await db
    .update(lessonSchedules)
    .set({ skipped })
    .where(eq(lessonSchedules.lessonId, lesson.id));

  const takingRows = await db
    .select({
      id: assignmentTakings.id,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(eq(assignments.lessonId, lesson.id));

  const targetIds = selectTakingIdsForSkipChange(takingRows, skipped);
  if (targetIds.length === 0) return { updatedCount: 0 };

  await db
    .update(assignmentTakings)
    .set({
      status: skipped ? "Skipped" : "Incomplete",
      readyForReview: false,
    })
    .where(inArray(assignmentTakings.id, targetIds));

  return { updatedCount: targetIds.length };
}

async function loadReschedulableLessons(
  householdId: string,
  studentUserId: string,
  courseIds?: string[],
): Promise<{
  lessons: ReschedulableLesson[];
  metaByLessonId: Map<string, RescheduleTargetMeta>;
}> {
  const empty = {
    lessons: [] as ReschedulableLesson[],
    metaByLessonId: new Map<string, RescheduleTargetMeta>(),
  };
  if (courseIds && courseIds.length === 0) return empty;

  const entries = await resolveHouseholdCourseStudents(householdId, {
    studentUserId,
    courseIds,
  });
  if (entries.length === 0) return empty;

  const enrollmentIds = entries
    .map((e) => e.enrollmentId)
    .filter((id): id is string => id !== null);
  const legacyCourseIds = [
    ...new Set(
      entries.filter((e) => e.source === "legacy").map((e) => e.courseId),
    ),
  ];

  const [schedRows, legacyRows] = await Promise.all([
    enrollmentIds.length > 0
      ? db
          .select({
            id: lessons.id,
            courseId: lessons.courseId,
            sortOrder: lessons.sortOrder,
            scheduleId: lessonSchedules.id,
            dueDate: lessonSchedules.dueDate,
            lessonDueDate: lessons.dueDate,
          })
          .from(lessonSchedules)
          .innerJoin(lessons, eq(lessonSchedules.lessonId, lessons.id))
          .where(
            and(
              inArray(lessonSchedules.enrollmentId, enrollmentIds),
              isNotNull(lessonSchedules.dueDate),
            ),
          )
      : Promise.resolve([]),
    legacyCourseIds.length > 0
      ? db
          .select({
            id: lessons.id,
            courseId: lessons.courseId,
            sortOrder: lessons.sortOrder,
            dueDate: lessons.dueDate,
          })
          .from(lessons)
          .where(
            and(
              inArray(lessons.courseId, legacyCourseIds),
              isNotNull(lessons.dueDate),
            ),
          )
      : Promise.resolve([]),
  ]);

  const schedLessonIds = schedRows.map((r) => r.id);
  const schedCountByLesson = new Map<string, number>();
  if (schedLessonIds.length > 0) {
    const counts = await db
      .select({ lessonId: lessonSchedules.lessonId })
      .from(lessonSchedules)
      .where(inArray(lessonSchedules.lessonId, schedLessonIds));
    for (const c of counts) {
      schedCountByLesson.set(
        c.lessonId,
        (schedCountByLesson.get(c.lessonId) ?? 0) + 1,
      );
    }
  }

  const metaByLessonId = new Map<string, RescheduleTargetMeta>();
  const combined: Array<{
    id: string;
    courseId: string;
    sortOrder: number;
    dueDate: string;
  }> = [];

  for (const row of schedRows) {
    if (row.dueDate == null) continue;
    combined.push({
      id: row.id,
      courseId: row.courseId,
      sortOrder: row.sortOrder,
      dueDate: row.dueDate,
    });
    metaByLessonId.set(row.id, {
      scheduleId: row.scheduleId,
      previousDueDate: row.dueDate,
      previousLessonDueDate: row.lessonDueDate,
      mirrorLessonDate: (schedCountByLesson.get(row.id) ?? 0) <= 1,
    });
  }
  for (const row of legacyRows) {
    if (row.dueDate == null || metaByLessonId.has(row.id)) continue;
    combined.push({
      id: row.id,
      courseId: row.courseId,
      sortOrder: row.sortOrder,
      dueDate: row.dueDate,
    });
    metaByLessonId.set(row.id, {
      scheduleId: null,
      previousDueDate: row.dueDate,
      previousLessonDueDate: row.dueDate,
      mirrorLessonDate: true,
    });
  }

  combined.sort(
    (a, b) => a.courseId.localeCompare(b.courseId) || a.sortOrder - b.sortOrder,
  );
  if (combined.length === 0) return empty;

  const lessonIds = combined.map((row) => row.id);
  const takingRows = await db
    .select({
      lessonId: assignments.lessonId,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(
      and(
        inArray(assignments.lessonId, lessonIds),
        eq(assignmentTakings.studentUserId, studentUserId),
      ),
    );

  const takingsByLesson = new Map<
    string,
    Array<{ status: string; graded: boolean }>
  >();
  for (const row of takingRows) {
    if (!row.lessonId) continue;
    const list = takingsByLesson.get(row.lessonId) ?? [];
    list.push({ status: row.status, graded: row.graded });
    takingsByLesson.set(row.lessonId, list);
  }

  return {
    lessons: combined.map((row) => {
      const statuses = takingsByLesson.get(row.id) ?? [];
      const skipped = lessonIsSkipped(statuses);
      const incomplete =
        statuses.length === 0
          ? true
          : !skipped &&
            statuses.some(
              (s) => s.status !== "Done" && s.status !== "Locked" && !s.graded,
            );
      return {
        id: row.id,
        courseId: row.courseId,
        dueDate: row.dueDate,
        incomplete,
        skipped,
      };
    }),
    metaByLessonId,
  };
}

async function applyLessonDateUpdates(
  householdId: string,
  label: string,
  updates: LessonDateUpdate[],
  metaByLessonId: Map<string, RescheduleTargetMeta>,
): Promise<number> {
  if (updates.length === 0) return 0;

  const snapshot: LessonDateSnapshot[] = [];
  for (const update of updates) {
    const meta = metaByLessonId.get(update.lessonId);
    if (!meta) continue;
    snapshot.push({
      lessonId: update.lessonId,
      scheduleId: meta.scheduleId,
      previousDueDate: meta.previousDueDate,
      previousLessonDueDate: meta.mirrorLessonDate
        ? meta.previousLessonDueDate
        : undefined,
    });
  }

  await recordCalendarOperation(householdId, label, snapshot);

  await db.transaction(async (tx) => {
    for (const update of updates) {
      const meta = metaByLessonId.get(update.lessonId);
      if (meta?.scheduleId) {
        await tx
          .update(lessonSchedules)
          .set({ dueDate: update.dueDate })
          .where(eq(lessonSchedules.id, meta.scheduleId));
        if (meta.mirrorLessonDate) {
          await tx
            .update(lessons)
            .set({ dueDate: update.dueDate })
            .where(eq(lessons.id, update.lessonId));
        }
      } else {
        await tx
          .update(lessons)
          .set({ dueDate: update.dueDate })
          .where(eq(lessons.id, update.lessonId));
      }
    }
  });

  return updates.length;
}

export async function rescheduleLessonsForParent(
  parentUserId: string,
  input: RescheduleInput,
): Promise<{ updatedCount: number }> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) throw new Error("Household not found");

  let updates: LessonDateUpdate[] = [];
  let metaByLessonId = new Map<string, RescheduleTargetMeta>();
  let label = "Reschedule lessons";

  if (input.mode === "catch_up") {
    const scoped = await loadReschedulableLessons(
      householdId,
      input.studentUserId,
    );
    updates = computeCatchUpLateLessons(scoped.lessons, input.targetDate);
    metaByLessonId = scoped.metaByLessonId;
    label = "Catch up late lessons";
  } else if (input.mode === "shift_early") {
    const scoped = await loadReschedulableLessons(
      householdId,
      input.studentUserId,
      input.courseIds,
    );
    updates = computeShiftCompletedEarly(scoped.lessons, input.targetDate);
    metaByLessonId = scoped.metaByLessonId;
    label = "Shift completed courses early";
  } else if (input.mode === "non_school_day") {
    const scoped = await loadReschedulableLessons(
      householdId,
      input.studentUserId,
      input.courseIds,
    );
    updates = computeShiftToNonSchoolDay(
      scoped.lessons,
      input.fromDate,
      input.toDate,
    );
    metaByLessonId = scoped.metaByLessonId;
    label = "Move non-school day lessons";
  } else {
    const scoped = await loadReschedulableLessons(
      householdId,
      input.studentUserId,
      [input.courseId],
    );
    updates = computeShiftCourseLessons(
      scoped.lessons,
      input.startDate,
      input.destinationDate,
    );
    metaByLessonId = scoped.metaByLessonId;
    label = "Shift course schedule";
  }

  const updatedCount = await applyLessonDateUpdates(
    householdId,
    label,
    updates,
    metaByLessonId,
  );
  return { updatedCount };
}

export async function dragRescheduleLessonForParent(
  parentUserId: string,
  input: {
    lessonId: string;
    targetDate: string;
    cascadeCourse: boolean;
  },
): Promise<{ dueDate: string; updatedCount: number }> {
  if (!input.cascadeCourse) {
    const res = await moveLessonDateForParent(
      parentUserId,
      input.lessonId,
      input.targetDate,
    );
    return { dueDate: res.dueDate, updatedCount: 1 };
  }

  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) throw new Error("Lesson not found");

  const [anchorLesson] = await db
    .select({
      id: lessons.id,
      courseId: lessons.courseId,
      sortOrder: lessons.sortOrder,
      dueDate: lessons.dueDate,
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(
      and(
        eq(lessons.id, input.lessonId),
        eq(courses.householdId, householdId),
      ),
    )
    .limit(1);

  if (!anchorLesson) throw new Error("Lesson not found");

  const anchorSchedules = await db
    .select({
      id: lessonSchedules.id,
      enrollmentId: lessonSchedules.enrollmentId,
      dueDate: lessonSchedules.dueDate,
    })
    .from(lessonSchedules)
    .where(eq(lessonSchedules.lessonId, anchorLesson.id));

  const currentBaseDate = anchorSchedules[0]?.dueDate ?? anchorLesson.dueDate;
  if (!currentBaseDate) {
    const res = await moveLessonDateForParent(
      parentUserId,
      input.lessonId,
      input.targetDate,
    );
    return { dueDate: res.dueDate, updatedCount: 1 };
  }

  const deltaDays = diffISODays(currentBaseDate, input.targetDate);
  if (deltaDays === 0) {
    return { dueDate: input.targetDate, updatedCount: 0 };
  }

  const courseLessons = await db
    .select({
      id: lessons.id,
      sortOrder: lessons.sortOrder,
      dueDate: lessons.dueDate,
    })
    .from(lessons)
    .where(
      and(
        eq(lessons.courseId, anchorLesson.courseId),
        gte(lessons.sortOrder, anchorLesson.sortOrder),
      ),
    )
    .orderBy(asc(lessons.sortOrder));

  const lessonIds = courseLessons.map((l) => l.id);
  const schedRows =
    lessonIds.length > 0
      ? await db
          .select({
            id: lessonSchedules.id,
            lessonId: lessonSchedules.lessonId,
            dueDate: lessonSchedules.dueDate,
          })
          .from(lessonSchedules)
          .where(inArray(lessonSchedules.lessonId, lessonIds))
      : [];

  const schedByLesson = new Map<
    string,
    Array<{ id: string; dueDate: string | null }>
  >();
  for (const s of schedRows) {
    const list = schedByLesson.get(s.lessonId) ?? [];
    list.push({ id: s.id, dueDate: s.dueDate });
    schedByLesson.set(s.lessonId, list);
  }

  const snapshot: LessonDateSnapshot[] = [];
  const scheduleUpdates: Array<{ id: string; dueDate: string }> = [];
  const lessonUpdates: Array<{ id: string; dueDate: string }> = [];

  for (const lesson of courseLessons) {
    const schedules = schedByLesson.get(lesson.id) ?? [];
    if (schedules.length > 0) {
      for (const s of schedules) {
        if (!s.dueDate) continue;
        const shifted = shiftISODate(s.dueDate, deltaDays);
        snapshot.push({
          lessonId: lesson.id,
          scheduleId: s.id,
          previousDueDate: s.dueDate,
          previousLessonDueDate:
            schedules.length <= 1 ? lesson.dueDate : undefined,
        });
        scheduleUpdates.push({ id: s.id, dueDate: shifted });
        if (schedules.length <= 1) {
          lessonUpdates.push({ id: lesson.id, dueDate: shifted });
        }
      }
    } else if (lesson.dueDate) {
      const shifted = shiftISODate(lesson.dueDate, deltaDays);
      snapshot.push({
        lessonId: lesson.id,
        previousDueDate: lesson.dueDate,
      });
      lessonUpdates.push({ id: lesson.id, dueDate: shifted });
    }
  }

  if (snapshot.length === 0) {
    return { dueDate: input.targetDate, updatedCount: 0 };
  }

  await recordCalendarOperation(
    householdId,
    `Drag & cascade (${deltaDays > 0 ? `+${deltaDays}` : deltaDays}d)`,
    snapshot,
  );

  await db.transaction(async (tx) => {
    for (const u of scheduleUpdates) {
      await tx
        .update(lessonSchedules)
        .set({ dueDate: u.dueDate })
        .where(eq(lessonSchedules.id, u.id));
    }
    for (const u of lessonUpdates) {
      await tx
        .update(lessons)
        .set({ dueDate: u.dueDate })
        .where(eq(lessons.id, u.id));
    }
  });

  return {
    dueDate: input.targetDate,
    updatedCount: new Set(snapshot.map((s) => s.lessonId)).size,
  };
}
