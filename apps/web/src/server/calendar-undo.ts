import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { calendarOperations, lessons, users } from "@/db/schema";

export type LessonDateSnapshot = {
  lessonId: string;
  previousDueDate: string | null;
};

export type LastCalendarOperation = {
  id: string;
  label: string;
};

export async function recordCalendarOperation(
  householdId: string,
  label: string,
  snapshot: LessonDateSnapshot[],
): Promise<void> {
  if (snapshot.length === 0) return;
  await db.insert(calendarOperations).values({
    householdId,
    label,
    snapshotJson: JSON.stringify(snapshot),
  });
}

export async function getLastCalendarOperationForParent(
  parentUserId: string,
): Promise<LastCalendarOperation | null> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  if (!parent || parent.role !== "parent") return null;

  const [row] = await db
    .select({ id: calendarOperations.id, label: calendarOperations.label })
    .from(calendarOperations)
    .where(eq(calendarOperations.householdId, parent.householdId))
    .orderBy(desc(calendarOperations.createdAt))
    .limit(1);

  return row ?? null;
}

export async function undoLastCalendarOperationForParent(
  parentUserId: string,
): Promise<{ undoneLabel: string; restoredCount: number } | null> {
  const [parent] = await db
    .select({ householdId: users.householdId, role: users.role })
    .from(users)
    .where(eq(users.id, parentUserId))
    .limit(1);
  if (!parent || parent.role !== "parent") return null;

  const [row] = await db
    .select()
    .from(calendarOperations)
    .where(eq(calendarOperations.householdId, parent.householdId))
    .orderBy(desc(calendarOperations.createdAt))
    .limit(1);

  if (!row) return null;

  let snapshot: LessonDateSnapshot[] = [];
  try {
    const parsed = JSON.parse(row.snapshotJson);
    if (Array.isArray(parsed)) snapshot = parsed;
  } catch {
    snapshot = [];
  }

  for (const item of snapshot) {
    await db
      .update(lessons)
      .set({ dueDate: item.previousDueDate })
      .where(eq(lessons.id, item.lessonId));
  }

  await db
    .delete(calendarOperations)
    .where(eq(calendarOperations.id, row.id));

  return { undoneLabel: row.label, restoredCount: snapshot.length };
}
