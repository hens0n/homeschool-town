"use server";

import { and, eq, inArray, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  gradeLines,
  questions,
  users,
} from "@/db/schema";
import { parseGradeSubmission } from "@/server/parse-grade-submission";

async function assertParentOwnsTaking(
  parentUserId: string,
  takingId: string,
): Promise<{ assignmentId: string }> {
  const [parent] = await db
    .select({
      householdId: users.householdId,
      canGrade: users.canGrade,
      role: users.role,
    })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);

  if (!parent || parent.role !== "parent" || !parent.canGrade) {
    throw new Error("Unauthorized");
  }

  const [taking] = await db
    .select({
      takingId: assignmentTakings.id,
      assignmentId: assignmentTakings.assignmentId,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .where(
      and(
        eq(assignmentTakings.id, takingId),
        eq(courses.householdId, parent.householdId),
      ),
    )
    .limit(1);

  if (!taking) {
    throw new Error("Taking not found");
  }

  return { assignmentId: taking.assignmentId };
}

export async function submitGradeAction(input: unknown): Promise<void> {
  const session = await requireParent();
  const submission = parseGradeSubmission(input);
  const { assignmentId } = await assertParentOwnsTaking(
    session.userId,
    submission.takingId,
  );

  await db.transaction(async (tx) => {
    if (submission.lines.length > 0) {
      const questionIds = submission.lines.map((line) => line.questionId);
      const validQuestions = await tx
        .select({ id: questions.id })
        .from(questions)
        .where(
          and(
            eq(questions.assignmentId, assignmentId),
            inArray(questions.id, questionIds),
          ),
        );
      if (validQuestions.length !== new Set(questionIds).size) {
        throw new Error("Invalid question in grade submission");
      }

      const now = new Date();
      await tx
        .insert(gradeLines)
        .values(
          submission.lines.map((line) => ({
            takingId: submission.takingId,
            questionId: line.questionId,
            pointsEarned: line.pointsEarned,
            isCorrect: line.isCorrect,
            comment: line.comment || null,
            updatedAt: now,
          })),
        )
        .onConflictDoUpdate({
          target: [gradeLines.takingId, gradeLines.questionId],
          set: {
            pointsEarned: sql`excluded.points_earned`,
            isCorrect: sql`excluded.is_correct`,
            comment: sql`excluded.comment`,
            updatedAt: sql`excluded.updated_at`,
          },
        });
    }

    await tx
      .update(assignmentTakings)
      .set({ graded: true, readyForReview: false })
      .where(eq(assignmentTakings.id, submission.takingId));
  });

  redirect("/assignments?tab=completed");
}