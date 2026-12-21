import { cache } from "react";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { courseEnrollments, courses, lessonSchedules, users } from "@/db/schema";
import {
  resolveEffectiveCourseStudents,
  resolveLessonDueDate,
  type EffectiveCourseStudentEntry,
} from "@/domain/courses";

export { resolveLessonDueDate };

async function loadHouseholdCourseStudents(
  householdId: string,
  studentUserId: string | null,
  courseIds?: string[],
): Promise<EffectiveCourseStudentEntry[]> {
  if (courseIds && courseIds.length === 0) return [];

  const courseRows = await db
    .select({
      id: courses.id,
      title: courses.title,
      legacyStudentUserId: courses.studentUserId,
      legacyStudentName: users.name,
    })
    .from(courses)
    .leftJoin(users, eq(courses.studentUserId, users.id))
    .where(
      courseIds
        ? and(
            eq(courses.householdId, householdId),
            inArray(courses.id, courseIds),
          )
        : eq(courses.householdId, householdId),
    )
    .orderBy(asc(courses.dailyOrder), asc(courses.title));

  if (courseRows.length === 0) return [];

  const enrollmentRows = await db
    .select({
      enrollmentId: courseEnrollments.id,
      courseId: courseEnrollments.courseId,
      studentUserId: courseEnrollments.studentUserId,
      studentName: users.name,
    })
    .from(courseEnrollments)
    .innerJoin(users, eq(courseEnrollments.studentUserId, users.id))
    .where(
      inArray(
        courseEnrollments.courseId,
        courseRows.map((c) => c.id),
      ),
    );

  return resolveEffectiveCourseStudents(
    courseRows,
    enrollmentRows,
    studentUserId,
  );
}

const cachedHouseholdCourseStudents = cache(
  async (
    householdId: string,
    studentUserId: string | null,
  ): Promise<EffectiveCourseStudentEntry[]> =>
    loadHouseholdCourseStudents(householdId, studentUserId),
);

/**
 * Resolves effective (course, student) pairs for a household using
 * courseEnrollments as the source of truth whenever a course has any
 * enrollment rows, falling back to legacy courses.studentUserId only
 * for unmigrated courses with zero enrollments.
 */
export async function resolveHouseholdCourseStudents(
  householdId: string,
  opts?: {
    studentUserId?: string | null;
    courseIds?: string[];
  },
): Promise<EffectiveCourseStudentEntry[]> {
  const studentFilter = opts?.studentUserId ?? null;
  if (!opts?.courseIds) {
    return cachedHouseholdCourseStudents(householdId, studentFilter);
  }
  return loadHouseholdCourseStudents(householdId, studentFilter, opts.courseIds);
}

const cachedStudentEffectiveCourses = cache(
  async (studentUserId: string): Promise<EffectiveCourseStudentEntry[]> => {
    const [student] = await db
      .select({
        id: users.id,
        householdId: users.householdId,
        role: users.role,
      })
      .from(users)
      .where(eq(users.id, studentUserId))
      .limit(1);

    if (!student || student.role !== "student") return [];

    return cachedHouseholdCourseStudents(student.householdId, student.id);
  },
);

/**
 * Resolves effective courses for a single student using courseEnrollments
 * as the source of truth for enrolled courses, falling back to legacy
 * courses.studentUserId only for unmigrated courses with zero enrollments.
 */
export async function resolveStudentEffectiveCourses(
  studentUserId: string,
  courseIds?: string[],
): Promise<EffectiveCourseStudentEntry[]> {
  if (courseIds && courseIds.length === 0) return [];
  const all = await cachedStudentEffectiveCourses(studentUserId);
  if (!courseIds) return all;
  const allowed = new Set(courseIds);
  return all.filter((entry) => allowed.has(entry.courseId));
}

/**
 * Returns the enrolled student IDs for a course, or the legacy
 * courses.studentUserId if the course has no enrollments.
 */
export async function resolvePrimaryStudentForCourse(
  householdId: string,
  courseId: string,
): Promise<EffectiveCourseStudentEntry | null> {
  const all = await cachedHouseholdCourseStudents(householdId, null);
  return all.find((entry) => entry.courseId === courseId) ?? null;
}

/**
 * Loads per-enrollment lesson due dates keyed by `${lessonId}:${studentUserId}`.
 * When a key is present in the returned map, its value (including `null`)
 * overrides the legacy `lessons.dueDate`.
 */
export async function loadScheduledDueDateMap(
  lessonIds: ReadonlyArray<string>,
  studentUserIds?: ReadonlyArray<string>,
): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  if (lessonIds.length === 0) return map;
  if (studentUserIds && studentUserIds.length === 0) return map;

  const uniqueLessonIds = [...new Set(lessonIds)];
  const uniqueStudentIds = studentUserIds ? [...new Set(studentUserIds)] : null;

  const rows = await db
    .select({
      lessonId: lessonSchedules.lessonId,
      studentUserId: courseEnrollments.studentUserId,
      dueDate: lessonSchedules.dueDate,
    })
    .from(lessonSchedules)
    .innerJoin(
      courseEnrollments,
      eq(lessonSchedules.enrollmentId, courseEnrollments.id),
    )
    .where(
      uniqueStudentIds
        ? and(
            inArray(lessonSchedules.lessonId, uniqueLessonIds),
            inArray(courseEnrollments.studentUserId, uniqueStudentIds),
          )
        : inArray(lessonSchedules.lessonId, uniqueLessonIds),
    );

  for (const row of rows) {
    map.set(`${row.lessonId}:${row.studentUserId}`, row.dueDate);
  }
  return map;
}
