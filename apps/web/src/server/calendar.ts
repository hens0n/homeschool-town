import { and, asc, eq, gte, inArray, isNotNull, isNull, lte, or } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  calendarEvents,
  courseEnrollments,
  courses,
  lessonSchedules,
  lessons,
  users,
} from "@/db/schema";
import { lessonIsSkipped } from "@/domain/calendar";
import {
  computeCatchUpLateLessons,
  computeShiftCompletedEarly,
  computeShiftCourseLessons,
  computeShiftToNonSchoolDay,
  shiftISODate,
  type LessonDateUpdate,
  type ReschedulableLesson,
} from "@/domain/calendar-reschedule";
import {
  recordCalendarOperation,
  type LessonDateSnapshot,
} from "@/server/calendar-undo";
import { selectTakingIdsForSkipChange } from "@/domain/courses";
import { resolveHouseholdCourseStudents } from "@/server/course-enrollments";

export type CalendarLessonChip = {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  courseColor: string;
  courseDailyOrder: number;
  dueDate: string;
  dueLabel: string | null;
  href: string;
  skipped: boolean;
};

async function skippedByLessonId(
  lessonIds: string[],
): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>();
  if (lessonIds.length === 0) return map;

  const takingRows = await db
    .select({
      lessonId: assignments.lessonId,
      status: assignmentTakings.status,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(inArray(assignments.lessonId, lessonIds));

  const statuses = new Map<string, Array<{ status: string }>>();
  for (const row of takingRows) {
    if (!row.lessonId) continue;
    const list = statuses.get(row.lessonId) ?? [];
    list.push({ status: row.status });
    statuses.set(row.lessonId, list);
  }

  for (const lessonId of lessonIds) {
    map.set(lessonId, lessonIsSkipped(statuses.get(lessonId) ?? []));
  }
  return map;
}

async function householdIdForParent(
  parentUserId: string,
): Promise<string | null> {
  const [parent] = await db
    .select({ householdId: users.householdId })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  return parent?.householdId ?? null;
}

export async function listCalendarLessons(
  parentUserId: string,
  from: string,
  to: string,
  studentUserId?: string | null,
): Promise<CalendarLessonChip[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const scheduledRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      dueDate: lessonSchedules.dueDate,
      dueLabel: lessons.dueLabel,
      courseId: courses.id,
      courseTitle: courses.title,
      courseColor: courses.color,
      courseDailyOrder: courses.dailyOrder,
      scheduleSkipped: lessonSchedules.skipped,
      enrollmentId: courseEnrollments.id,
    })
    .from(lessonSchedules)
    .innerJoin(
      courseEnrollments,
      eq(lessonSchedules.enrollmentId, courseEnrollments.id),
    )
    .innerJoin(lessons, eq(lessonSchedules.lessonId, lessons.id))
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .where(
      studentUserId
        ? and(
            eq(courses.householdId, householdId),
            isNotNull(lessonSchedules.dueDate),
            gte(lessonSchedules.dueDate, from),
            lte(lessonSchedules.dueDate, to),
            eq(courseEnrollments.studentUserId, studentUserId),
          )
        : and(
            eq(courses.householdId, householdId),
            isNotNull(lessonSchedules.dueDate),
            gte(lessonSchedules.dueDate, from),
            lte(lessonSchedules.dueDate, to),
          ),
    );

  const enrolledCourseIds = new Set(
    (
      await db
        .select({ courseId: courseEnrollments.courseId })
        .from(courseEnrollments)
        .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
        .where(eq(courses.householdId, householdId))
    ).map((r) => r.courseId),
  );

  const legacyRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      dueDate: lessons.dueDate,
      dueLabel: lessons.dueLabel,
      courseId: courses.id,
      courseTitle: courses.title,
      courseColor: courses.color,
      courseDailyOrder: courses.dailyOrder,
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(
      studentUserId
        ? and(
            eq(courses.householdId, householdId),
            isNotNull(lessons.dueDate),
            gte(lessons.dueDate, from),
            lte(lessons.dueDate, to),
            eq(courses.studentUserId, studentUserId),
          )
        : and(
            eq(courses.householdId, householdId),
            isNotNull(lessons.dueDate),
            gte(lessons.dueDate, from),
            lte(lessons.dueDate, to),
          ),
    );

  const unmigratedLegacy = legacyRows.filter(
    (row) => !enrolledCourseIds.has(row.courseId) && row.dueDate != null,
  );

  const datedScheduled = scheduledRows.filter(
    (row): row is typeof row & { dueDate: string } => row.dueDate != null,
  );
  const allLessonIds = [
    ...new Set([
      ...datedScheduled.map((r) => r.id),
      ...unmigratedLegacy.map((r) => r.id),
    ]),
  ];
  const skippedMap = await skippedByLessonId(allLessonIds);

  return [
    ...datedScheduled.map((row) => ({
      id: row.id,
      title: row.title,
      courseId: row.courseId,
      courseTitle: row.courseTitle,
      courseColor: row.courseColor,
      courseDailyOrder: row.courseDailyOrder,
      dueDate: row.dueDate,
      dueLabel: row.dueLabel,
      href: `/courses/${row.courseId}/${row.id}`,
      skipped: row.scheduleSkipped || (skippedMap.get(row.id) ?? false),
    })),
    ...unmigratedLegacy.map((row) => ({
      id: row.id,
      title: row.title,
      courseId: row.courseId,
      courseTitle: row.courseTitle,
      courseColor: row.courseColor,
      courseDailyOrder: row.courseDailyOrder,
      dueDate: row.dueDate!,
      dueLabel: row.dueLabel,
      href: `/courses/${row.courseId}/${row.id}`,
      skipped: skippedMap.get(row.id) ?? false,
    })),
  ].sort(
    (a, b) =>
      a.dueDate.localeCompare(b.dueDate) ||
      a.courseDailyOrder - b.courseDailyOrder ||
      a.courseTitle.localeCompare(b.courseTitle) ||
      a.title.localeCompare(b.title),
  );
}

export async function listCalendarLessonsForStudent(
  studentUserId: string,
  from: string,
  to: string,
): Promise<CalendarLessonChip[]> {
  const [student] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, studentUserId))
    .limit(1);

  if (!student || student.role !== "student") return [];

  const scheduledRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      dueDate: lessonSchedules.dueDate,
      dueLabel: lessons.dueLabel,
      courseId: courses.id,
      courseTitle: courses.title,
      courseColor: courses.color,
      courseDailyOrder: courses.dailyOrder,
      scheduleSkipped: lessonSchedules.skipped,
    })
    .from(lessonSchedules)
    .innerJoin(
      courseEnrollments,
      eq(lessonSchedules.enrollmentId, courseEnrollments.id),
    )
    .innerJoin(lessons, eq(lessonSchedules.lessonId, lessons.id))
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .where(
      and(
        eq(courseEnrollments.studentUserId, studentUserId),
        isNotNull(lessonSchedules.dueDate),
        gte(lessonSchedules.dueDate, from),
        lte(lessonSchedules.dueDate, to),
      ),
    );

  const dated = scheduledRows.filter(
    (row): row is typeof row & { dueDate: string } => row.dueDate != null,
  );
  const skippedMap = await skippedByLessonId(dated.map((row) => row.id));

  return dated
    .map((row) => ({
      id: row.id,
      title: row.title,
      courseId: row.courseId,
      courseTitle: row.courseTitle,
      courseColor: row.courseColor,
      courseDailyOrder: row.courseDailyOrder,
      dueDate: row.dueDate,
      dueLabel: row.dueLabel,
      href: `/courses/${row.courseId}/${row.id}`,
      skipped: row.scheduleSkipped || (skippedMap.get(row.id) ?? false),
    }))
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        a.courseDailyOrder - b.courseDailyOrder ||
        a.courseTitle.localeCompare(b.courseTitle) ||
        a.title.localeCompare(b.title),
    );
}

export type CalendarEventChip = {
  id: string;
  title: string;
  eventDate: string;
  studentUserId: string | null;
};

export async function listCalendarEvents(
  parentUserId: string,
  from: string,
  to: string,
  studentUserId?: string | null,
): Promise<CalendarEventChip[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const scope = studentUserId
    ? and(
        eq(calendarEvents.householdId, householdId),
        gte(calendarEvents.eventDate, from),
        lte(calendarEvents.eventDate, to),
        or(
          eq(calendarEvents.studentUserId, studentUserId),
          isNull(calendarEvents.studentUserId),
        ),
      )
    : and(
        eq(calendarEvents.householdId, householdId),
        gte(calendarEvents.eventDate, from),
        lte(calendarEvents.eventDate, to),
      );

  return db
    .select({
      id: calendarEvents.id,
      title: calendarEvents.title,
      eventDate: calendarEvents.eventDate,
      studentUserId: calendarEvents.studentUserId,
    })
    .from(calendarEvents)
    .where(scope)
    .orderBy(asc(calendarEvents.eventDate), asc(calendarEvents.title));
}

export async function listCalendarEventsForStudent(
  studentUserId: string,
  from: string,
  to: string,
): Promise<CalendarEventChip[]> {
  const [student] = await db
    .select({
      id: users.id,
      role: users.role,
      householdId: users.householdId,
    })
    .from(users)
    .where(eq(users.id, studentUserId))
    .limit(1);

  if (!student || student.role !== "student") return [];

  return db
    .select({
      id: calendarEvents.id,
      title: calendarEvents.title,
      eventDate: calendarEvents.eventDate,
      studentUserId: calendarEvents.studentUserId,
    })
    .from(calendarEvents)
    .where(
      and(
        eq(calendarEvents.householdId, student.householdId),
        gte(calendarEvents.eventDate, from),
        lte(calendarEvents.eventDate, to),
        or(
          eq(calendarEvents.studentUserId, student.id),
          isNull(calendarEvents.studentUserId),
        ),
      ),
    )
    .orderBy(asc(calendarEvents.eventDate), asc(calendarEvents.title));
}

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

export type CalendarCourseOption = {
  id: string;
  title: string;
  studentUserId: string;
};

export async function listHouseholdCoursesForCalendar(
  parentUserId: string,
): Promise<CalendarCourseOption[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const entries = await resolveHouseholdCourseStudents(householdId);
  return entries
    .map((entry) => ({
      id: entry.courseId,
      title: entry.courseTitle,
      studentUserId: entry.studentUserId,
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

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

export type RescheduleInput =
  | {
      mode: "catch_up";
      studentUserId: string;
      targetDate: string;
    }
  | {
      mode: "shift_early";
      studentUserId: string;
      courseIds: string[];
      targetDate: string;
    }
  | {
      mode: "non_school_day";
      studentUserId: string;
      courseIds: string[];
      fromDate: string;
      toDate: string;
    }
  | {
      mode: "shift_course";
      studentUserId: string;
      courseId: string;
      startDate: string;
      destinationDate: string;
    };

type RescheduleTargetMeta = {
  scheduleId: string | null;
  previousDueDate: string;
  previousLessonDueDate: string | null;
  mirrorLessonDate: boolean;
};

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
