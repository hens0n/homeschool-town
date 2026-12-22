import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseEnrollments,
  courses,
  lessonSchedules,
  lessons,
  schoolYears,
  users,
} from "@/db/schema";
import { householdIdForParent } from "@/server/auth-context";

export async function enrollStudentInCourseForParent(
  parentUserId: string,
  input: {
    courseId: string;
    studentUserId: string;
    schoolYearId: string;
  },
): Promise<{ id: string } | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const [[course], [student], [schoolYear]] = await Promise.all([
    db
      .select({ id: courses.id, studentUserId: courses.studentUserId })
      .from(courses)
      .where(
        and(
          eq(courses.id, input.courseId),
          eq(courses.householdId, householdId),
        ),
      )
      .limit(1),
    db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, input.studentUserId),
          eq(users.householdId, householdId),
          eq(users.role, "student"),
        ),
      )
      .limit(1),
    db
      .select({ id: schoolYears.id })
      .from(schoolYears)
      .where(
        and(
          eq(schoolYears.id, input.schoolYearId),
          eq(schoolYears.householdId, householdId),
        ),
      )
      .limit(1),
  ]);

  if (!course || !student || !schoolYear) return null;

  const enrollmentId = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(courseEnrollments)
      .values({
        courseId: course.id,
        studentUserId: student.id,
        schoolYearId: schoolYear.id,
        status: "active",
      })
      .onConflictDoNothing({
        target: [
          courseEnrollments.courseId,
          courseEnrollments.studentUserId,
          courseEnrollments.schoolYearId,
        ],
      })
      .returning({ id: courseEnrollments.id });

    if (!created) {
      throw new Error(
        "This student is already assigned to this course for that school year",
      );
    }

    if (!course.studentUserId) {
      await tx
        .update(courses)
        .set({ studentUserId: student.id })
        .where(eq(courses.id, course.id));
    }

    const courseLessons = await tx
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.courseId, course.id));

    if (courseLessons.length > 0) {
      await tx
        .insert(lessonSchedules)
        .values(
          courseLessons.map((lesson) => ({
            enrollmentId: created.id,
            lessonId: lesson.id,
            dueDate: null,
            skipped: false,
          })),
        )
        .onConflictDoNothing({
          target: [lessonSchedules.enrollmentId, lessonSchedules.lessonId],
        });
    }

    const courseAssignments = await tx
      .select({ id: assignments.id })
      .from(assignments)
      .where(eq(assignments.courseId, course.id));

    if (courseAssignments.length > 0) {
      const assignmentIds = courseAssignments.map((a) => a.id);
      const existingTakings = await tx
        .select({ assignmentId: assignmentTakings.assignmentId })
        .from(assignmentTakings)
        .where(
          and(
            inArray(assignmentTakings.assignmentId, assignmentIds),
            eq(assignmentTakings.studentUserId, student.id),
          ),
        );
      const existingSet = new Set(existingTakings.map((t) => t.assignmentId));
      const missing = assignmentIds.filter((id) => !existingSet.has(id));
      if (missing.length > 0) {
        await tx
          .insert(assignmentTakings)
          .values(
            missing.map((assignmentId) => ({
              assignmentId,
              studentUserId: student.id,
              status: "Incomplete" as const,
              graded: false,
              readyForReview: false,
            })),
          )
          .onConflictDoNothing({
            target: [
              assignmentTakings.assignmentId,
              assignmentTakings.studentUserId,
              assignmentTakings.attemptNumber,
            ],
          });
      }
    }

    return created.id;
  });

  return { id: enrollmentId };
}

export async function updateEnrollmentStatusForParent(
  parentUserId: string,
  enrollmentId: string,
  status: "active" | "completed" | "unassigned",
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const [row] = await db
    .select({ id: courseEnrollments.id })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .where(
      and(
        eq(courseEnrollments.id, enrollmentId),
        eq(courses.householdId, householdId),
      ),
    )
    .limit(1);
  if (!row) return false;

  await db
    .update(courseEnrollments)
    .set({ status })
    .where(eq(courseEnrollments.id, row.id));
  return true;
}

export async function removeEnrollmentForParent(
  parentUserId: string,
  enrollmentId: string,
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const [row] = await db
    .select({ id: courseEnrollments.id })
    .from(courseEnrollments)
    .innerJoin(courses, eq(courseEnrollments.courseId, courses.id))
    .where(
      and(
        eq(courseEnrollments.id, enrollmentId),
        eq(courses.householdId, householdId),
      ),
    )
    .limit(1);
  if (!row) return false;

  await db.delete(courseEnrollments).where(eq(courseEnrollments.id, row.id));
  return true;
}
