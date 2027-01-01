import { and, asc, eq, gte, inArray, isNotNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  assignmentTakings,
  assignments,
  readingLogs,
  routineCompletions,
  routineTasks,
  studySessions,
  users,
} from "@/db/schema";
import { addDays, formatISODate, parseISODate } from "@/domain/calendar";
import { takingCountsTowardLessonProgress } from "@/domain/courses";
import { routineTaskAppliesOnDate } from "@/domain/records";
import { computeStudyStreak } from "@/domain/today";
import { householdIdForParent } from "@/server/auth-context";
import { listCalendarLessonsForStudent } from "@/server/calendar";
import { listRecentHelpRequestsForStudent } from "@/server/help-requests";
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
  const streakWindowStart = formatISODate(addDays(parseISODate(todayISO), -60));

  const [
    userRows,
    tasks,
    todayLessons,
    recentReading,
    recentStudySessions,
    recentRoutineDates,
    recentCompletedTakingDates,
    helpRequests,
  ] = await Promise.all([
    db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, studentUserId))
      .limit(1),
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
        dateFinished: readingLogs.dateFinished,
      })
      .from(readingLogs)
      .where(
        and(
          eq(readingLogs.studentUserId, studentUserId),
          gte(readingLogs.dateFinished, streakWindowStart),
        ),
      ),
    db
      .select({
        id: studySessions.id,
        label: studySessions.label,
        mode: studySessions.mode,
        durationMinutes: studySessions.durationMinutes,
        sessionDate: studySessions.sessionDate,
      })
      .from(studySessions)
      .where(
        and(
          eq(studySessions.studentUserId, studentUserId),
          gte(studySessions.sessionDate, streakWindowStart),
        ),
      ),
    db
      .select({ completedDate: routineCompletions.completedDate })
      .from(routineCompletions)
      .where(
        and(
          eq(routineCompletions.studentUserId, studentUserId),
          gte(routineCompletions.completedDate, streakWindowStart),
        ),
      ),
    db
      .select({ completedDate: assignmentTakings.completedDate })
      .from(assignmentTakings)
      .where(
        and(
          eq(assignmentTakings.studentUserId, studentUserId),
          isNotNull(assignmentTakings.completedDate),
          gte(assignmentTakings.completedDate, streakWindowStart),
        ),
      ),
    listRecentHelpRequestsForStudent(studentUserId),
  ]);

  const activeTodayTasks = tasks.filter((t) =>
    routineTaskAppliesOnDate(t, todayISO),
  );
  const activeLessons = todayLessons.filter((l) => !l.skipped);
  const lessonIds = activeLessons.map((l) => l.id);

  const [completions, lessonTakingRows] = await Promise.all([
    activeTodayTasks.length > 0
      ? db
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
      : Promise.resolve([]),
    lessonIds.length > 0
      ? db
          .select({
            lessonId: assignments.lessonId,
            flow: assignments.flow,
            status: assignmentTakings.status,
            graded: assignmentTakings.graded,
          })
          .from(assignmentTakings)
          .innerJoin(
            assignments,
            eq(assignmentTakings.assignmentId, assignments.id),
          )
          .where(
            and(
              eq(assignmentTakings.studentUserId, studentUserId),
              inArray(assignments.lessonId, lessonIds),
            ),
          )
      : Promise.resolve([]),
  ]);

  const doneSet = new Set(completions.map((c) => c.taskId));

  const takingStatsByLesson = new Map<
    string,
    { total: number; done: number; hasQuiz: boolean }
  >();
  for (const row of lessonTakingRows) {
    if (!row.lessonId) continue;
    const stats = takingStatsByLesson.get(row.lessonId) ?? {
      total: 0,
      done: 0,
      hasQuiz: false,
    };
    stats.total += 1;
    if (takingCountsTowardLessonProgress(row)) stats.done += 1;
    if (row.flow === "OnlineAssessment") stats.hasQuiz = true;
    takingStatsByLesson.set(row.lessonId, stats);
  }

  const todayReading = recentReading.filter((r) => r.dateFinished === todayISO);
  const todayFocusSessions = recentStudySessions.filter(
    (s) => s.sessionDate === todayISO && s.mode === "focus",
  );

  const activityDates: string[] = [
    ...recentReading.map((r) => r.dateFinished),
    ...recentStudySessions.map((s) => s.sessionDate),
    ...recentRoutineDates.map((r) => r.completedDate),
    ...recentCompletedTakingDates
      .map((t) => t.completedDate)
      .filter((d): d is string => d != null),
  ];

  const streakDays = computeStudyStreak(activityDates, todayISO);
  const readingMinutesToday = todayReading.reduce(
    (sum, r) => sum + r.minutesRead,
    0,
  );
  const focusMinutesToday = todayFocusSessions.reduce(
    (sum, s) => sum + s.durationMinutes,
    0,
  );

  return {
    studentName: userRows[0]?.name ?? "Student",
    todayISO,
    streakDays,
    focusMinutesToday,
    readingMinutesToday,
    readingEntriesToday: todayReading,
    tasks: activeTodayTasks.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      recurrence: t.recurrence,
      completed: doneSet.has(t.id),
    })),
    lessons: activeLessons.map((l) => {
      const stats = takingStatsByLesson.get(l.id) ?? {
        total: 0,
        done: 0,
        hasQuiz: false,
      };
      return {
        id: l.id,
        courseId: l.courseId,
        title: l.title,
        courseTitle: l.courseTitle,
        courseColor: l.courseColor,
        href: l.href,
        estimatedMinutes: l.estimatedMinutes,
        assignmentCount: stats.total,
        completedAssignmentCount: stats.done,
        hasQuiz: stats.hasQuiz,
        isDone: stats.total > 0 && stats.done >= stats.total,
      };
    }),
    helpRequests,
  };
}
