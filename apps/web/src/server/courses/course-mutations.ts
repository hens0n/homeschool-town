import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseEnrollments,
  courseGradeSettings,
  courses,
  users,
} from "@/db/schema";
import { serializeScheduleDays } from "@/domain/course-options";
import { planLegacyCourseStudentReassignment } from "@/domain/courses";
import { householdIdForParent } from "@/server/auth-context";
import { getCourseForParent } from "@/server/courses/queries";
import type { UpdateCourseOptionsInput } from "@/server/courses/types";

export async function updateCourseStatusForParent(
  parentUserId: string,
  courseId: string,
  status: "active" | "completed" | "unassigned",
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const updated = await db
    .update(courses)
    .set({ status })
    .where(and(eq(courses.id, courseId), eq(courses.householdId, householdId)))
    .returning({ id: courses.id });

  return updated.length > 0;
}

export async function createCourseForParent(
  parentUserId: string,
  input: {
    title: string;
    color?: string;
    gradeScale?: "10-point" | "7-point";
  },
): Promise<{ id: string } | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const created = await db.transaction(async (tx) => {
    const [course] = await tx
      .insert(courses)
      .values({
        householdId,
        studentUserId: null,
        title,
        ...(input.color ? { color: input.color } : {}),
      })
      .returning({ id: courses.id });

    if (input.gradeScale) {
      await tx
        .insert(courseGradeSettings)
        .values({
          courseId: course.id,
          gradeScale: input.gradeScale,
        })
        .onConflictDoUpdate({
          target: courseGradeSettings.courseId,
          set: { gradeScale: input.gradeScale },
        });
    }

    return course;
  });

  return { id: created.id };
}

export async function updateCourseForParent(
  parentUserId: string,
  courseId: string,
  input: UpdateCourseOptionsInput,
): Promise<boolean> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return false;

  const course = await getCourseForParent(parentUserId, courseId);
  if (!course) return false;

  let nextStudentId: string | null = null;
  if (input.studentUserId) {
    const [student] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.id, input.studentUserId),
          eq(users.householdId, householdId),
          eq(users.role, "student"),
        ),
      )
      .limit(1);
    if (!student) return false;
    nextStudentId = student.id;
  }

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const updateSet: Partial<typeof courses.$inferInsert> = {
    title,
    studentUserId: nextStudentId,
  };
  if (input.dailyOrder !== undefined) updateSet.dailyOrder = input.dailyOrder;
  if (input.color !== undefined) updateSet.color = input.color;
  if (input.changeScheduleAfterStarting !== undefined) {
    updateSet.changeScheduleAfterStarting = input.changeScheduleAfterStarting;
  }
  if (input.startDate !== undefined) updateSet.startDate = input.startDate;
  if (input.scheduleType !== undefined) {
    updateSet.scheduleType = input.scheduleType;
  }
  if (input.scheduleDays !== undefined) {
    updateSet.scheduleDays = serializeScheduleDays(input.scheduleDays);
  }
  if (input.lessonsPerDay !== undefined) {
    updateSet.lessonsPerDay = input.lessonsPerDay;
  }
  if (input.reportPeriodType !== undefined) {
    updateSet.reportPeriodType = input.reportPeriodType;
  }
  if (input.manuallyManageDates !== undefined) {
    updateSet.manuallyManageDates = input.manuallyManageDates;
  }
  if (input.reportPeriodEndDates !== undefined) {
    updateSet.reportPeriodEndDatesJson = JSON.stringify(
      input.reportPeriodEndDates,
    );
  }
  if (input.productExpiresAt !== undefined) {
    updateSet.productExpiresAt = input.productExpiresAt;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(courses)
      .set(updateSet)
      .where(
        and(eq(courses.id, course.id), eq(courses.householdId, householdId)),
      );

    if (input.gradeScale !== undefined) {
      await tx
        .insert(courseGradeSettings)
        .values({
          courseId: course.id,
          gradeScale: input.gradeScale,
        })
        .onConflictDoUpdate({
          target: courseGradeSettings.courseId,
          set: {
            gradeScale: input.gradeScale,
            updatedAt: new Date(),
          },
        });
    }

    if (nextStudentId && nextStudentId !== course.studentUserId) {
      const [courseAssignments, enrollmentRows] = await Promise.all([
        tx
          .select({ id: assignments.id })
          .from(assignments)
          .where(eq(assignments.courseId, course.id)),
        tx
          .select({ id: courseEnrollments.id })
          .from(courseEnrollments)
          .where(eq(courseEnrollments.courseId, course.id)),
      ]);

      if (courseAssignments.length > 0) {
        const assignmentIds = courseAssignments.map((a) => a.id);
        const existingTakings = await tx
          .select({
            id: assignmentTakings.id,
            assignmentId: assignmentTakings.assignmentId,
            studentUserId: assignmentTakings.studentUserId,
          })
          .from(assignmentTakings)
          .where(inArray(assignmentTakings.assignmentId, assignmentIds));

        const plan = planLegacyCourseStudentReassignment({
          previousStudentUserId: course.studentUserId,
          nextStudentUserId: nextStudentId,
          assignmentIds,
          enrollmentCount: enrollmentRows.length,
          existingTakings,
        });

        if (plan.reassignTakingIds.length > 0 && course.studentUserId) {
          await tx
            .update(assignmentTakings)
            .set({ studentUserId: nextStudentId })
            .where(
              and(
                inArray(assignmentTakings.id, plan.reassignTakingIds),
                eq(assignmentTakings.studentUserId, course.studentUserId),
              ),
            );
        }

        if (
          plan.createMissingForStudentId &&
          plan.missingAssignmentIds.length > 0
        ) {
          await tx
            .insert(assignmentTakings)
            .values(
              plan.missingAssignmentIds.map((assignmentId) => ({
                assignmentId,
                studentUserId: plan.createMissingForStudentId!,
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
    }
  });

  return true;
}
