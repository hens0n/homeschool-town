import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  users,
} from "@/db/schema";
import { canGrantRetake } from "@/domain/assignments";

export type GrantRetakeResult =
  | { ok: true; newTakingId: string }
  | { ok: false; error: string };

export async function grantRetakeForParent(
  parentUserId: string,
  takingId: string,
): Promise<GrantRetakeResult> {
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
    return { ok: false, error: "Unauthorized" };
  }

  const [source] = await db
    .select({
      takingId: assignmentTakings.id,
      assignmentId: assignmentTakings.assignmentId,
      studentUserId: assignmentTakings.studentUserId,
      flow: assignments.flow,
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

  if (!source) {
    return { ok: false, error: "Taking not found" };
  }

  if (!canGrantRetake(source.flow)) {
    return { ok: false, error: "Retake not available for this assignment" };
  }

  const created = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`retake:${source.assignmentId}:${source.studentUserId}`}))`,
    );

    const [latest] = await tx
      .select({ attemptNumber: assignmentTakings.attemptNumber })
      .from(assignmentTakings)
      .where(
        and(
          eq(assignmentTakings.assignmentId, source.assignmentId),
          eq(assignmentTakings.studentUserId, source.studentUserId),
        ),
      )
      .orderBy(desc(assignmentTakings.attemptNumber))
      .limit(1);

    const nextAttempt = (latest?.attemptNumber ?? 0) + 1;

    const [row] = await tx
      .insert(assignmentTakings)
      .values({
        assignmentId: source.assignmentId,
        studentUserId: source.studentUserId,
        attemptNumber: nextAttempt,
        status: "Incomplete",
        graded: false,
        readyForReview: false,
      })
      .returning({ id: assignmentTakings.id });

    return row;
  });

  if (!created) {
    return { ok: false, error: "Could not create retake" };
  }

  return { ok: true, newTakingId: created.id };
}
