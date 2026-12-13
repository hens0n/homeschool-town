import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  courses,
  users,
} from "@/db/schema";
import { canUnskipAssignmentRow } from "@/domain/assignments";

export async function unskipTakingForParent(
  parentUserId: string,
  takingId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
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

  const [taking] = await db
    .select({
      id: assignmentTakings.id,
      status: assignmentTakings.status,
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
  if (
    !canUnskipAssignmentRow({
      status: taking.status,
      tab: "skipped",
    })
  ) {
    return { ok: false, error: "Cannot unskip" };
  }

  await db
    .update(assignmentTakings)
    .set({ status: "Incomplete", readyForReview: false })
    .where(eq(assignmentTakings.id, takingId));

  return { ok: true };
}
