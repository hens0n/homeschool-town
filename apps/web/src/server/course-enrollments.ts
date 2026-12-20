import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { courseEnrollments, courses, users } from "@/db/schema";
import {
  resolveEffectiveCourseStudents,
  type EffectiveCourseStudentEntry,
} from "@/domain/courses";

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
  if (opts?.courseIds && opts.courseIds.length === 0) return [];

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
      opts?.courseIds
        ? and(
            eq(courses.householdId, householdId),
            inArray(courses.id, opts.courseIds),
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
    opts?.studentUserId,
  );
}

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

  const [student] = await db
    .select({ id: users.id, householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, studentUserId))
    .limit(1);

  if (!student || student.role !== "student") return [];

  return resolveHouseholdCourseStudents(student.householdId, {
    studentUserId: student.id,
    courseIds,
  });
}

/**
 * Returns the enrolled student IDs for a course, or the legacy
 * courses.studentUserId if the course has no enrollments.
 */
export async function resolvePrimaryStudentForCourse(
  householdId: string,
  courseId: string,
): Promise<EffectiveCourseStudentEntry | null> {
  const entries = await resolveHouseholdCourseStudents(householdId, {
    courseIds: [courseId],
  });
  return entries[0] ?? null;
}
