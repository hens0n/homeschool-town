"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  gradeLines,
  users,
} from "@/db/schema";
import { parseGradeSubmission } from "@/server/parse-grade-submission";

async function assertParentOwnsTaking(
  parentUserId: string,
  takingId: string,
): Promise<void> {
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
    .select({ takingId: assignmentTakings.id })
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
}

export async function submitGradeAction(input: unknown): Promise<void> {
  const session = await requireParent();
  const submission = parseGradeSubmission(input);
  await assertParentOwnsTaking(session.userId, submission.takingId);

  await db.transaction(async (tx) => {
    for (const line of submission.lines) {
      const [existing] = await tx
        .select({ id: gradeLines.id })
        .from(gradeLines)
        .where(
          and(
            eq(gradeLines.takingId, submission.takingId),
            eq(gradeLines.questionId, line.questionId),
          ),
        )
        .limit(1);

      if (existing) {
        await tx
          .update(gradeLines)
          .set({
            pointsEarned: line.pointsEarned,
            isCorrect: line.isCorrect,
            comment: line.comment || null,
            updatedAt: new Date(),
          })
          .where(eq(gradeLines.id, existing.id));
      } else {
        await tx.insert(gradeLines).values({
          takingId: submission.takingId,
          questionId: line.questionId,
          pointsEarned: line.pointsEarned,
          isCorrect: line.isCorrect,
          comment: line.comment || null,
        });
      }
    }

    await tx
      .update(assignmentTakings)
      .set({ graded: true, readyForReview: false })
      .where(eq(assignmentTakings.id, submission.takingId));
  });

  redirect("/assignments?tab=completed");
}