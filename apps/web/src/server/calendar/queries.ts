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
} from "@/db/schema";
import {
  DEFAULT_LESSON_ESTIMATED_MINUTES,
  lessonIsSkipped,
} from "@/domain/calendar";
import {
  householdIdForParent,
  loadUserContext,
} from "@/server/auth-context";
import { resolveHouseholdCourseStudents } from "@/server/course-enrollments";
import type {
  CalendarCourseOption,
  CalendarEventChip,
  CalendarLessonChip,
} from "@/server/calendar/types";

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

async function estimatedMinutesByLessonId(
  lessonIds: string[],
  videoDurationByLessonId: Map<string, number | null>,
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (lessonIds.length === 0) return map;

  const assignmentRows = await db
    .select({
      lessonId: assignments.lessonId,
      expectedDurationSeconds: assignments.expectedDurationSeconds,
    })
    .from(assignments)
    .where(inArray(assignments.lessonId, lessonIds));

  const assignmentSecsByLesson = new Map<string, number>();
  for (const row of assignmentRows) {
    if (!row.lessonId) continue;
    const secs = row.expectedDurationSeconds ?? 0;
    if (secs > 0) {
      assignmentSecsByLesson.set(
        row.lessonId,
        (assignmentSecsByLesson.get(row.lessonId) ?? 0) + secs,
      );
    }
  }

  for (const id of lessonIds) {
    const videoSecs = videoDurationByLessonId.get(id) ?? 0;
    const assignSecs = assignmentSecsByLesson.get(id) ?? 0;
    const totalSecs = videoSecs + assignSecs;
    map.set(
      id,
      totalSecs > 0
        ? Math.max(5, Math.round(totalSecs / 60))
        : DEFAULT_LESSON_ESTIMATED_MINUTES,
    );
  }
  return map;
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
      videoDurationSeconds: lessons.videoDurationSeconds,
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
      videoDurationSeconds: lessons.videoDurationSeconds,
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
  const videoDurationMap = new Map<string, number | null>();
  for (const r of datedScheduled) {
    videoDurationMap.set(r.id, r.videoDurationSeconds);
  }
  for (const r of unmigratedLegacy) {
    if (!videoDurationMap.has(r.id)) {
      videoDurationMap.set(r.id, r.videoDurationSeconds);
    }
  }
  const [skippedMap, estimatedMap] = await Promise.all([
    skippedByLessonId(allLessonIds),
    estimatedMinutesByLessonId(allLessonIds, videoDurationMap),
  ]);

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
      estimatedMinutes:
        estimatedMap.get(row.id) ?? DEFAULT_LESSON_ESTIMATED_MINUTES,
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
      estimatedMinutes:
        estimatedMap.get(row.id) ?? DEFAULT_LESSON_ESTIMATED_MINUTES,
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
  const student = await loadUserContext(studentUserId);
  if (!student || student.role !== "student") return [];

  const scheduledRows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      dueDate: lessonSchedules.dueDate,
      dueLabel: lessons.dueLabel,
      videoDurationSeconds: lessons.videoDurationSeconds,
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
  const ids = dated.map((row) => row.id);
  const videoDurationMap = new Map<string, number | null>(
    dated.map((row) => [row.id, row.videoDurationSeconds]),
  );
  const [skippedMap, estimatedMap] = await Promise.all([
    skippedByLessonId(ids),
    estimatedMinutesByLessonId(ids, videoDurationMap),
  ]);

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
      estimatedMinutes:
        estimatedMap.get(row.id) ?? DEFAULT_LESSON_ESTIMATED_MINUTES,
    }))
    .sort(
      (a, b) =>
        a.dueDate.localeCompare(b.dueDate) ||
        a.courseDailyOrder - b.courseDailyOrder ||
        a.courseTitle.localeCompare(b.courseTitle) ||
        a.title.localeCompare(b.title),
    );
}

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
  const student = await loadUserContext(studentUserId);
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
