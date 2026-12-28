"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireParent, requireSession } from "@/auth/session";
import { db } from "@/db/client";
import { routineCompletions, routineTasks, users } from "@/db/schema";
import { formatISODate } from "@/domain/calendar";
import { ROUTINE_CATEGORIES, ROUTINE_RECURRENCES } from "@/domain/records";
import { householdIdForParent, loadUserContext } from "@/server/auth-context";

const createTaskSchema = z.object({
  studentUserId: z.string().uuid(),
  title: z.string().trim().min(1, "Task title is required").max(160),
  category: z.enum(ROUTINE_CATEGORIES),
  recurrence: z.enum(ROUTINE_RECURRENCES),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

export async function createRoutineTaskAction(input: {
  studentUserId: string;
  title: string;
  category: (typeof ROUTINE_CATEGORIES)[number];
  recurrence: (typeof ROUTINE_RECURRENCES)[number];
  dueDate?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireParent();
  const parsed = createTaskSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid task",
    };
  }

  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return { ok: false, error: "Unauthorized" };

  const [student] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, parsed.data.studentUserId),
        eq(users.householdId, householdId),
        eq(users.role, "student"),
      ),
    )
    .limit(1);
  if (!student) return { ok: false, error: "Student not found" };

  await db.insert(routineTasks).values({
    householdId,
    studentUserId: student.id,
    title: parsed.data.title,
    category: parsed.data.category,
    recurrence: parsed.data.recurrence,
    dueDate:
      parsed.data.recurrence === "once"
        ? (parsed.data.dueDate ?? formatISODate(new Date()))
        : null,
  });

  revalidatePath("/routine");
  revalidatePath("/student/today");
  revalidatePath("/records");
  return { ok: true };
}

export async function deleteRoutineTaskAction(taskId: string): Promise<void> {
  const session = await requireParent();
  const parsed = z.string().uuid().safeParse(taskId);
  if (!parsed.success) return;
  const householdId = await householdIdForParent(session.userId);
  if (!householdId) return;

  await db
    .delete(routineTasks)
    .where(
      and(
        eq(routineTasks.id, parsed.data),
        eq(routineTasks.householdId, householdId),
      ),
    );

  revalidatePath("/routine");
  revalidatePath("/student/today");
}

export async function toggleRoutineTaskAction(input: {
  taskId: string;
  completed: boolean;
  date?: string;
}): Promise<{ ok: boolean }> {
  const session = await requireSession();
  const parsedId = z.string().uuid().safeParse(input.taskId);
  if (!parsedId.success) return { ok: false };

  const user = await loadUserContext(session.userId);
  if (!user) return { ok: false };

  const [task] = await db
    .select({
      id: routineTasks.id,
      householdId: routineTasks.householdId,
      studentUserId: routineTasks.studentUserId,
    })
    .from(routineTasks)
    .where(eq(routineTasks.id, parsedId.data))
    .limit(1);
  if (!task || task.householdId !== user.householdId) return { ok: false };
  if (user.role === "student" && task.studentUserId !== user.id) {
    return { ok: false };
  }

  const completedDate =
    input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date)
      ? input.date
      : formatISODate(new Date());

  if (input.completed) {
    await db
      .insert(routineCompletions)
      .values({
        taskId: task.id,
        studentUserId: task.studentUserId,
        completedDate,
      })
      .onConflictDoNothing({
        target: [routineCompletions.taskId, routineCompletions.completedDate],
      });
  } else {
    await db
      .delete(routineCompletions)
      .where(
        and(
          eq(routineCompletions.taskId, task.id),
          eq(routineCompletions.completedDate, completedDate),
        ),
      );
  }

  revalidatePath("/routine");
  revalidatePath("/student/today");
  return { ok: true };
}
