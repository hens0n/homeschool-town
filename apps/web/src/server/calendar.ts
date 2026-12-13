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
import { recordCalendarOperation } from "@/server/calendar-undo";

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
    const courseFilter = assignedStudentId
      ? and(
          eq(courses.householdId, user.householdId),
          eq(courses.studentUserId, assignedStudentId),
        )
      : eq(courses.householdId, user.householdId);

    const affected = await db
      .select({ id: lessons.id, dueDate: lessons.dueDate })
      .from(lessons)
      .innerJoin(courses, eq(lessons.courseId, courses.id))
      .where(and(courseFilter, eq(lessons.dueDate, input.eventDate)));

    if (affected.length > 0) {
      await recordCalendarOperation(
        user.householdId,
        `Shift lessons for "${title}"`,
        affected.map((l) => ({ lessonId: l.id, previousDueDate: l.dueDate })),
      );
      const nextDate = shiftISODate(input.eventDate, 1);
      for (const l of affected) {
        await db
          .update(lessons)
          .set({ dueDate: nextDate })
          .where(eq(lessons.id, l.id));
      }
    }
  }

  return { id: inserted[0]!.id };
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

  const rows = await db
    .select({
      id: courses.id,
      title: courses.title,
      studentUserId: courses.studentUserId,
    })
    .from(courses)
    .where(
      and(
        eq(courses.householdId, householdId),
        isNotNull(courses.studentUserId),
      ),
    )
    .orderBy(asc(courses.title));

  return rows
    .filter((row): row is CalendarCourseOption => row.studentUserId !== null);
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

export async function moveLessonDateForParent(
  parentUserId: string,
  lessonId: string,
  dueDate: string,
): Promise<{ dueDate: string }> {
  const householdId = await householdIdForParent(parentUserId);
  const lesson = await verifyLessonInParentHousehold(parentUserId, lessonId);
  if (!lesson || !householdId) throw new Error("Lesson not found");

  await recordCalendarOperation(householdId, "Reschedule lesson", [
    { lessonId: lesson.id, previousDueDate: lesson.dueDate },
  ]);
  await db.update(lessons).set({ dueDate }).where(eq(lessons.id, lesson.id));
  return { dueDate };
}

export async function moveLessonNextDayForParent(
  parentUserId: string,
  lessonId: string,
): Promise<{ dueDate: string }> {
  const lesson = await verifyLessonInParentHousehold(parentUserId, lessonId);
  if (!lesson || !lesson.dueDate) throw new Error("Lesson not found");

  const nextDate = shiftISODate(lesson.dueDate, 1);
  await db
    .update(lessons)
    .set({ dueDate: nextDate })
    .where(eq(lessons.id, lesson.id));
  return { dueDate: nextDate };
}

export async function setLessonSkippedForParent(
  parentUserId: string,
  lessonId: string,
  skipped: boolean,
): Promise<{ updatedCount: number }> {
  const lesson = await verifyLessonInParentHousehold(parentUserId, lessonId);
  if (!lesson) throw new Error("Lesson not found");

  const takingRows = await db
    .select({ id: assignmentTakings.id })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(eq(assignments.lessonId, lesson.id));

  if (takingRows.length === 0) return { updatedCount: 0 };

  const takingIds = takingRows.map((row) => row.id);
  await db
    .update(assignmentTakings)
    .set(
      skipped
        ? { status: "Skipped", readyForReview: false }
        : { status: "Incomplete", readyForReview: false },
    )
    .where(inArray(assignmentTakings.id, takingIds));

  return { updatedCount: takingIds.length };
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

async function loadReschedulableLessons(
  householdId: string,
  studentUserId: string,
  courseIds?: string[],
): Promise<ReschedulableLesson[]> {
  if (courseIds && courseIds.length === 0) return [];

  const rows = await db
    .select({
      id: lessons.id,
      courseId: lessons.courseId,
      dueDate: lessons.dueDate,
    })
    .from(lessons)
    .innerJoin(courses, eq(lessons.courseId, courses.id))
    .where(
      courseIds
        ? and(
            eq(courses.householdId, householdId),
            eq(courses.studentUserId, studentUserId),
            inArray(courses.id, courseIds),
            isNotNull(lessons.dueDate),
          )
        : and(
            eq(courses.householdId, householdId),
            eq(courses.studentUserId, studentUserId),
            isNotNull(lessons.dueDate),
          ),
    )
    .orderBy(asc(lessons.courseId), asc(lessons.sortOrder));

  const dated = rows.filter(
    (row): row is typeof row & { dueDate: string } => row.dueDate != null,
  );
  if (dated.length === 0) return [];

  const lessonIds = dated.map((row) => row.id);
  const takingRows = await db
    .select({
      lessonId: assignments.lessonId,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(inArray(assignments.lessonId, lessonIds));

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

  return dated.map((row) => {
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
  });
}

async function applyLessonDateUpdates(
  updates: LessonDateUpdate[],
): Promise<number> {
  for (const update of updates) {
    await db
      .update(lessons)
      .set({ dueDate: update.dueDate })
      .where(eq(lessons.id, update.lessonId));
  }
  return updates.length;
}

export async function rescheduleLessonsForParent(
  parentUserId: string,
  input: RescheduleInput,
): Promise<{ updatedCount: number }> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) throw new Error("Household not found");

  let updates: LessonDateUpdate[] = [];

  if (input.mode === "catch_up") {
    const scoped = await loadReschedulableLessons(
      householdId,
      input.studentUserId,
    );
    updates = computeCatchUpLateLessons(scoped, input.targetDate);
  } else if (input.mode === "shift_early") {
    const scoped = await loadReschedulableLessons(
      householdId,
      input.studentUserId,
      input.courseIds,
    );
    updates = computeShiftCompletedEarly(scoped, input.targetDate);
  } else if (input.mode === "non_school_day") {
    const scoped = await loadReschedulableLessons(
      householdId,
      input.studentUserId,
      input.courseIds,
    );
    updates = computeShiftToNonSchoolDay(scoped, input.fromDate, input.toDate);
  } else {
    const scoped = await loadReschedulableLessons(
      householdId,
      input.studentUserId,
      [input.courseId],
    );
    updates = computeShiftCourseLessons(
      scoped,
      input.startDate,
      input.destinationDate,
    );
  }

  const updatedCount = await applyLessonDateUpdates(updates);
  return { updatedCount };
}
