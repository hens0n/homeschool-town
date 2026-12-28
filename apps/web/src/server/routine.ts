import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  readingLogs,
  routineCompletions,
  routineTasks,
} from "@/db/schema";
import { formatISODate } from "@/domain/calendar";
import { routineTaskAppliesOnDate } from "@/domain/records";
import { householdIdForParent } from "@/server/auth-context";
import { listCalendarLessonsForStudent } from "@/server/calendar";
import { listHouseholdStudents } from "@/server/profile";

export type RoutineTaskDto = {
  id: string;
  studentUserId: string;
  studentName: string;
  title: string;
  category: string;
  recurrence: string;
  dueDate: string | null;
  sortOrder: number;
  isActive: boolean;
  completedToday: boolean;
};

export async function listRoutineTasksForParent(
  parentUserId: string,
  studentId?: string | null,
  todayISO: string = formatISODate(new Date()),
): Promise<RoutineTaskDto[]> {
  const householdId = await householdIdForParent(parentUserId);
  if (!householdId) return [];

  const students = await listHouseholdStudents(parentUserId);
  const nameById = new Map(students.map((s) => [s.id, s.name]));

  const conditions = [eq(routineTasks.householdId, householdId)];
  if (studentId) {
    conditions.push(eq(routineTasks.studentUserId, studentId));
  }

  const tasks = await db
    .select()
    .from(routineTasks)
    .where(and(...conditions))
    .orderBy(asc(routineTasks.sortOrder), asc(routineTasks.title));

  if (tasks.length === 0) return [];

  const completions = await db
    .select({ taskId: routineCompletions.taskId })
    .from(routineCompletions)
    .where(
      and(
        inArray(
          routineCompletions.taskId,
          tasks.map((t) => t.id),
        ),
        eq(routineCompletions.completedDate, todayISO),
      ),
    );
  const doneSet = new Set(completions.map((c) => c.taskId));

  return tasks.map((t) => ({
    id: t.id,
    studentUserId: t.studentUserId,
    studentName: nameById.get(t.studentUserId) ?? "Student",
    title: t.title,
    category: t.category,
    recurrence: t.recurrence,
    dueDate: t.dueDate,
    sortOrder: t.sortOrder,
    isActive: t.isActive,
    completedToday: doneSet.has(t.id),
  }));
}

export async function getStudentTodayChecklist(
  studentUserId: string,
  todayISO: string = formatISODate(new Date()),
) {
  const [tasks, todayLessons, todayReading] = await Promise.all([
    db
      .select()
      .from(routineTasks)
      .where(
        and(
          eq(routineTasks.studentUserId, studentUserId),
          eq(routineTasks.isActive, true),
        ),
      )
      .orderBy(asc(routineTasks.sortOrder), asc(routineTasks.title)),
    listCalendarLessonsForStudent(studentUserId, todayISO, todayISO),
    db
      .select({
        id: readingLogs.id,
        title: readingLogs.title,
        minutesRead: readingLogs.minutesRead,
        pages: readingLogs.pages,
      })
      .from(readingLogs)
      .where(
        and(
          eq(readingLogs.studentUserId, studentUserId),
          eq(readingLogs.dateFinished, todayISO),
        ),
      ),
  ]);

  const activeTodayTasks = tasks.filter((t) =>
    routineTaskAppliesOnDate(t, todayISO),
  );
  const completions =
    activeTodayTasks.length > 0
      ? await db
          .select({ taskId: routineCompletions.taskId })
          .from(routineCompletions)
          .where(
            and(
              inArray(
                routineCompletions.taskId,
                activeTodayTasks.map((t) => t.id),
              ),
              eq(routineCompletions.completedDate, todayISO),
            ),
          )
      : [];
  const doneSet = new Set(completions.map((c) => c.taskId));

  return {
    todayISO,
    tasks: activeTodayTasks.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      recurrence: t.recurrence,
      completed: doneSet.has(t.id),
    })),
    lessons: todayLessons.filter((l) => !l.skipped),
    readingMinutesToday: todayReading.reduce(
      (sum, r) => sum + r.minutesRead,
      0,
    ),
    readingEntriesToday: todayReading,
  };
}
