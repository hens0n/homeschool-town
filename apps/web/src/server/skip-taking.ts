import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
} from "@/db/schema";
import { canSkipGradebookTaking } from "@/domain/assignments";
import { gradingParentContext } from "@/server/auth-context";

export async function skipTakingForParent(
  parentUserId: string,
  takingId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parent = await gradingParentContext(parentUserId);
  if (!parent) {
    return { ok: false, error: "Unauthorized" };
  }

  const [taking] = await db
    .select({
      id: assignmentTakings.id,
      status: assignmentTakings.status,
      graded: assignmentTakings.graded,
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

  if (!taking) return { ok: false, error: "Taking not found" };
  if (!canSkipGradebookTaking(taking)) {
    return { ok: false, error: "Cannot skip" };
  }

  await db
    .update(assignmentTakings)
    .set({ status: "Skipped", readyForReview: false })
    .where(eq(assignmentTakings.id, takingId));

  return { ok: true };
}
