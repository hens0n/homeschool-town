import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseGradeSettings,
  courses,
  users,
} from "@/db/schema";
import { serializeScheduleDays } from "@/domain/course-options";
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
  input: { title: string },
): Promise<{ id: string } | null> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return null;

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const [created] = await db
    .insert(courses)
    .values({
      householdId,
      studentUserId: null,
      title,
    })
    .returning({ id: courses.id });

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

  await db
    .update(courses)
    .set(updateSet)
    .where(and(eq(courses.id, course.id), eq(courses.householdId, householdId)));

  if (input.gradeScale !== undefined) {
    await db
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
    const courseAssignments = await db
      .select({ id: assignments.id })
      .from(assignments)
      .where(eq(assignments.courseId, course.id));
    if (courseAssignments.length > 0) {
      const assignmentIds = courseAssignments.map((a) => a.id);
      const existingTakings = await db
        .select({
          id: assignmentTakings.id,
          assignmentId: assignmentTakings.assignmentId,
        })
        .from(assignmentTakings)
        .where(inArray(assignmentTakings.assignmentId, assignmentIds));

      if (existingTakings.length > 0) {
        await db
          .update(assignmentTakings)
          .set({ studentUserId: nextStudentId })
          .where(inArray(assignmentTakings.assignmentId, assignmentIds));
      }

      const assignmentsWithTaking = new Set(
        existingTakings.map((t) => t.assignmentId),
      );
      const missingIds = assignmentIds.filter(
        (id) => !assignmentsWithTaking.has(id),
      );
      if (missingIds.length > 0) {
        await db.insert(assignmentTakings).values(
          missingIds.map((assignmentId) => ({
            assignmentId,
            studentUserId: nextStudentId,
            status: "Incomplete" as const,
            graded: false,
            readyForReview: false,
          })),
        );
      }
    }
  }

  return true;
}
