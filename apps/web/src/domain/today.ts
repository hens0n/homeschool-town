import { addDays, formatISODate, parseISODate } from "@/domain/calendar";

export type DailyProgressSummary = {
  completedCount: number;
  totalCount: number;
  percent: number;
  allDone: boolean;
};

export function computeDailyProgress(input: {
  lessonsTotal: number;
  lessonsCompleted: number;
  tasksTotal: number;
  tasksCompleted: number;
}): DailyProgressSummary {
  const totalCount = Math.max(0, input.lessonsTotal) + Math.max(0, input.tasksTotal);
  const completedCount =
    Math.min(Math.max(0, input.lessonsCompleted), Math.max(0, input.lessonsTotal)) +
    Math.min(Math.max(0, input.tasksCompleted), Math.max(0, input.tasksTotal));

  if (totalCount === 0) {
    return { completedCount: 0, totalCount: 0, percent: 0, allDone: false };
  }

  const percent = Math.min(100, Math.round((completedCount / totalCount) * 100));
  return {
    completedCount,
    totalCount,
    percent,
    allDone: completedCount >= totalCount,
  };
}

/**
 * Computes consecutive active study days ending on `todayISO` (or yesterday if
 * today hasn't had activity yet, so a student sees their ongoing streak in the morning).
 */
export function computeStudyStreak(
  activityDatesISO: ReadonlyArray<string>,
  todayISO: string,
): number {
  const activeSet = new Set(
    activityDatesISO.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= todayISO),
  );
  if (activeSet.size === 0) return 0;

  let cursor = parseISODate(todayISO);
  if (!activeSet.has(todayISO)) {
    const yesterdayISO = formatISODate(addDays(cursor, -1));
    if (!activeSet.has(yesterdayISO)) return 0;
    cursor = addDays(cursor, -1);
  }

  let streak = 0;
  while (activeSet.has(formatISODate(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function formatTimerClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
