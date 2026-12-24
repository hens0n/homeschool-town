"use server";

import { and, asc, eq, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { requireParent } from "@/auth/session";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  questions,
} from "@/db/schema";
import { saveInlineGradesForParent } from "@/server/assignments";
import { householdIdForParent } from "@/server/auth-context";
import { revalidateGradingSurfaces } from "@/server/revalidate";

const saveInlineGradesSchema = z.array(
  z.object({
    takingId: z.string().uuid(),
    pointsEarned: z.number().min(0).max(10000),
  }),
);

export async function saveInlineGradesAction(
  updates: Array<{ takingId: string; pointsEarned: number }>,
): Promise<void> {
  const session = await requireParent();
  const parsed = saveInlineGradesSchema.parse(updates);
  if (parsed.length === 0) return;

  await saveInlineGradesForParent(session.userId, parsed);

  revalidateGradingSurfaces();
}

export async function clearDoneItemsAction(): Promise<{
  clearedCount: number;
}> {
  const session = await requireParent();
  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return { clearedCount: 0 };

  const rows = await db
    .select({ id: assignmentTakings.id })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .where(
      and(
        eq(courses.householdId, householdId),
        eq(assignmentTakings.readyForReview, true),
        or(
          eq(assignmentTakings.graded, true),
          eq(assignmentTakings.status, "Done"),
        ),
      ),
    );

  if (rows.length === 0) return { clearedCount: 0 };

  const ids = rows.map((r) => r.id);
  await db
    .update(assignmentTakings)
    .set({ readyForReview: false })
    .where(inArray(assignmentTakings.id, ids));

  revalidateGradingSurfaces();
  return { clearedCount: ids.length };
}

export type AnswerKeyDto = {
  title: string;
  items: Array<{
    id: string;
    sortOrder: number;
    prompt: string;
    correctAnswer: string;
    pointsPossible: number;
  }>;
};

export async function getAnswerKeyAction(
  takingId: string,
): Promise<AnswerKeyDto | null> {
  const session = await requireParent();
  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return null;

  const [taking] = await db
    .select({
      assignmentId: assignments.id,
      title: assignments.title,
    })
    .from(assignmentTakings)
    .innerJoin(assignments, eq(assignmentTakings.assignmentId, assignments.id))
    .innerJoin(courses, eq(assignments.courseId, courses.id))
    .where(
      and(
        eq(assignmentTakings.id, takingId),
        eq(courses.householdId, householdId),
      ),
    )
    .limit(1);

  if (!taking) return null;

  const qRows = await db
    .select({
      id: questions.id,
      sortOrder: questions.sortOrder,
      prompt: questions.prompt,
      correctAnswer: questions.correctAnswer,
      pointsPossible: questions.pointsPossible,
    })
    .from(questions)
    .where(eq(questions.assignmentId, taking.assignmentId))
    .orderBy(asc(questions.sortOrder));

  return {
    title: taking.title,
    items: qRows,
  };
}
