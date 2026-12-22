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
import { householdIdForParent } from "@/server/auth-context";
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
