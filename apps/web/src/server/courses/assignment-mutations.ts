import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courseEnrollments,
  courses,
  gradeLines,
  questions,
  studentAnswers,
} from "@/db/schema";
import { isTakingCompleted } from "@/domain/assignments";
import { formatISODate } from "@/domain/calendar";
import { householdIdForParent } from "@/server/auth-context";
import { resolvePrimaryStudentForCourse } from "@/server/course-enrollments";
import { getLessonForParent } from "@/server/courses/queries";

export type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function deleteAssignmentsCascade(
  tx: DbTransaction,
  assignmentIds: string[],
) {
  if (assignmentIds.length === 0) return;

  const takingRows = await tx
    .select({ id: assignmentTakings.id })
    .from(assignmentTakings)
    .where(inArray(assignmentTakings.assignmentId, assignmentIds));
  const takingIds = takingRows.map((row) => row.id);

  if (takingIds.length > 0) {
    await tx
      .delete(gradeLines)
      .where(inArray(gradeLines.takingId, takingIds));
    await tx
      .delete(studentAnswers)
      .where(inArray(studentAnswers.takingId, takingIds));
    await tx
      .delete(assignmentTakings)
      .where(inArray(assignmentTakings.id, takingIds));
  }

  await tx
    .delete(questions)
    .where(inArray(questions.assignmentId, assignmentIds));
  await tx
    .delete(assignments)
    .where(inArray(assignments.id, assignmentIds));
}

export async function createAssignmentForLesson(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  input: {
    title: string;
    flow: "OnlineAssessment" | "EcontentTask" | "Other";
    weightCategory?: string | null;
  },
): Promise<{ assignmentId: string; takingId: string | null } | null> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return null;

  const [course] = await db
    .select({ studentUserId: courses.studentUserId })
    .from(courses)
    .where(eq(courses.id, courseId))
    .limit(1);
  if (!course) return null;

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const existingOrders = await db
    .select({ sortOrder: assignments.sortOrder })
    .from(assignments)
    .where(
      and(
        eq(assignments.courseId, courseId),
        eq(assignments.lessonId, lessonId),
      ),
    );
  const nextOrder =
    existingOrders.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;

  const [assignment] = await db
    .insert(assignments)
    .values({
      courseId,
      lessonId,
      title,
      sortOrder: nextOrder,
      flow: input.flow,
      weightCategory: input.weightCategory?.trim() || null,
    })
    .returning({ id: assignments.id });

  const enrollments = await db
    .select({ studentUserId: courseEnrollments.studentUserId })
    .from(courseEnrollments)
    .where(eq(courseEnrollments.courseId, courseId));

  const studentIds = [
    ...new Set(
      enrollments.length > 0
        ? enrollments.map((e) => e.studentUserId)
        : course.studentUserId
          ? [course.studentUserId]
          : [],
    ),
  ];

  if (studentIds.length === 0) {
    return { assignmentId: assignment.id, takingId: null };
  }

  const insertedTakings = await db
    .insert(assignmentTakings)
    .values(
      studentIds.map((studentUserId) => ({
        assignmentId: assignment.id,
        studentUserId,
        status: "Incomplete" as const,
        graded: false,
        readyForReview: false,
      })),
    )
    .returning({ id: assignmentTakings.id });

  return {
    assignmentId: assignment.id,
    takingId: insertedTakings[0]?.id ?? null,
  };
}

export async function updateAssignmentForParent(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
  input: {
    title: string;
    gradebookTitle?: string | null;
    sortOrder?: number;
    expectedDurationSeconds?: number | null;
    flow: "OnlineAssessment" | "EcontentTask" | "Other";
    weightCategory?: string | null;
    targetLessonId?: string;
    completedDate?: string | null;
    updateAllCompletedInLesson?: boolean;
  },
): Promise<boolean> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return false;

  const targetLessonId = input.targetLessonId ?? lessonId;
  if (targetLessonId !== lessonId) {
    const targetLesson = await getLessonForParent(
      parentUserId,
      courseId,
      targetLessonId,
    );
    if (!targetLesson) throw new Error("Target lesson not found");
  }

  const title = input.title.trim();
  if (!title) throw new Error("Title is required");

  const gradebookTitle =
    input.gradebookTitle === undefined
      ? undefined
      : input.gradebookTitle?.trim() || null;

  const householdId = await householdIdForParent(parentUserId);
  const primaryStudent = householdId
    ? await resolvePrimaryStudentForCourse(householdId, courseId)
    : null;

  return db.transaction(async (tx) => {
    const updateValues: Partial<typeof assignments.$inferInsert> = {
      title,
      flow: input.flow,
      lessonId: targetLessonId,
    };
    if (gradebookTitle !== undefined) {
      updateValues.gradebookTitle = gradebookTitle;
    }
    if (input.sortOrder !== undefined) {
      updateValues.sortOrder = input.sortOrder;
    }
    if (input.expectedDurationSeconds !== undefined) {
      updateValues.expectedDurationSeconds = input.expectedDurationSeconds;
    }
    if (input.weightCategory !== undefined) {
      updateValues.weightCategory = input.weightCategory?.trim() || null;
    }

    const updated = await tx
      .update(assignments)
      .set(updateValues)
      .where(
        and(
          eq(assignments.id, assignmentId),
          eq(assignments.courseId, courseId),
          eq(assignments.lessonId, lessonId),
        ),
      )
      .returning({ id: assignments.id });

    if (updated.length === 0) return false;

    if (input.completedDate !== undefined) {
      const takingRows = await tx
        .select({
          id: assignmentTakings.id,
          studentUserId: assignmentTakings.studentUserId,
          status: assignmentTakings.status,
          graded: assignmentTakings.graded,
        })
        .from(assignmentTakings)
        .where(
          primaryStudent
            ? and(
                eq(assignmentTakings.assignmentId, assignmentId),
                eq(
                  assignmentTakings.studentUserId,
                  primaryStudent.studentUserId,
                ),
              )
            : eq(assignmentTakings.assignmentId, assignmentId),
        );

      const primaryTaking = takingRows[0];
      if (
        primaryTaking &&
        isTakingCompleted(primaryTaking.status, primaryTaking.graded)
      ) {
        await tx
          .update(assignmentTakings)
          .set({ completedDate: input.completedDate })
          .where(eq(assignmentTakings.id, primaryTaking.id));

        if (input.updateAllCompletedInLesson && input.completedDate) {
          const siblingTakings = await tx
            .select({
              id: assignmentTakings.id,
              status: assignmentTakings.status,
              graded: assignmentTakings.graded,
            })
            .from(assignmentTakings)
            .innerJoin(
              assignments,
              eq(assignmentTakings.assignmentId, assignments.id),
            )
            .where(
              and(
                eq(assignments.courseId, courseId),
                eq(assignments.lessonId, targetLessonId),
                eq(
                  assignmentTakings.studentUserId,
                  primaryTaking.studentUserId,
                ),
              ),
            );

          const completedIds = siblingTakings
            .filter((t) => isTakingCompleted(t.status, t.graded))
            .map((t) => t.id);

          if (completedIds.length > 0) {
            await tx
              .update(assignmentTakings)
              .set({ completedDate: input.completedDate })
              .where(inArray(assignmentTakings.id, completedIds));
          }
        }
      }
    }

    return true;
  });
}

export async function deleteAssignmentForParent(
  parentUserId: string,
  courseId: string,
  lessonId: string,
  assignmentId: string,
): Promise<boolean> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return false;

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: assignments.id })
      .from(assignments)
      .where(
        and(
          eq(assignments.id, assignmentId),
          eq(assignments.courseId, courseId),
          eq(assignments.lessonId, lessonId),
        ),
      )
      .limit(1);
    if (!existing) return false;

    await deleteAssignmentsCascade(tx, [existing.id]);
    return true;
  });
}

export async function completeAllAssignmentsOnLesson(
  parentUserId: string,
  courseId: string,
  lessonId: string,
): Promise<{ updatedCount: number }> {
  const lesson = await getLessonForParent(parentUserId, courseId, lessonId);
  if (!lesson) return { updatedCount: 0 };

  const takings = await db
    .select({ id: assignmentTakings.id, status: assignmentTakings.status })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .where(eq(assignments.lessonId, lesson.id));

  const toComplete = takings
    .filter((t) => t.status === "Incomplete")
    .map((t) => t.id);

  if (toComplete.length === 0) return { updatedCount: 0 };

  await db
    .update(assignmentTakings)
    .set({
      status: "Done",
      readyForReview: false,
      completedDate: formatISODate(new Date()),
    })
    .where(inArray(assignmentTakings.id, toComplete));

  return { updatedCount: toComplete.length };
}
