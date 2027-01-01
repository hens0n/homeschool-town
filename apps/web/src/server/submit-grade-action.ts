"use server";

import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  gradeLines,
  questions,
} from "@/db/schema";
import { clampPointsEarned } from "@/domain/grading";
import { gradingParentContext } from "@/server/auth-context";
import { parseGradeSubmission } from "@/server/parse-grade-submission";
import { revalidateGradingSurfaces } from "@/server/revalidate";

async function assertParentOwnsTaking(
  parentUserId: string,
  takingId: string,
): Promise<{ assignmentId: string; courseId: string; householdId: string }> {
  const parent = await gradingParentContext(parentUserId);
  if (!parent) {
    throw new Error("Unauthorized");
  }

  const [taking] = await db
    .select({
      takingId: assignmentTakings.id,
      assignmentId: assignmentTakings.assignmentId,
      courseId: assignments.courseId,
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

  return {
    assignmentId: taking.assignmentId,
    courseId: taking.courseId,
    householdId: parent.householdId,
  };
}

export async function submitGradeAction(input: unknown): Promise<void> {
  const session = await requireParent();
  const submission = parseGradeSubmission(input);
  const { assignmentId, courseId, householdId } = await assertParentOwnsTaking(
    session.userId,
    submission.takingId,
  );

  await db.transaction(async (tx) => {
    if (submission.lines.length > 0) {
      const questionIds = submission.lines.map((line) => line.questionId);
      const validQuestions = await tx
        .select({
          id: questions.id,
          pointsPossible: questions.pointsPossible,
        })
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

      const maxPointsByQuestion = new Map(
        validQuestions.map((q) => [q.id, q.pointsPossible]),
      );

      const now = new Date();
      await tx
        .insert(gradeLines)
        .values(
          submission.lines.map((line) => ({
            takingId: submission.takingId,
            questionId: line.questionId,
            pointsEarned: clampPointsEarned(
              line.pointsEarned,
              maxPointsByQuestion.get(line.questionId) ?? 0,
            ),
            isCorrect: line.isCorrect,
            comment: line.comment.trim() || null,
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

  revalidateGradingSurfaces(courseId);

  if (submission.redirectMode === "next") {
    const [nextTaking] = await db
      .select({ id: assignmentTakings.id })
      .from(assignmentTakings)
      .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
      .innerJoin(courses, eq(assignments.courseId, courses.id))
      .where(
        and(
          eq(courses.householdId, householdId),
          eq(assignmentTakings.readyForReview, true),
          eq(assignmentTakings.graded, false),
          ne(assignmentTakings.id, submission.takingId),
        ),
      )
      .orderBy(asc(assignments.title))
      .limit(1);

    if (nextTaking) {
      redirect(`/assessment/grade/${nextTaking.id}`);
    }
  }

  redirect("/assignments?tab=completed");
}
