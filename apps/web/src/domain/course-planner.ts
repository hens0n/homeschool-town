import { addDays, formatISODate, parseISODate } from "./calendar";
import { WEEKDAYS, type Weekday } from "./course-options";

export type PlannerLessonRow = {
  id: string;
  title: string;
  dueLabel: string | null;
  dueDate: string | null;
  sortOrder: number;
  skipped: boolean;
  progressPercent: number | null;
};

export type PlannerLessonDraft = {
  id: string;
  included: boolean;
  dueDate: string;
};

export type PlannerLessonUpdate = {
  lessonId: string;
  dueDate: string | null;
  skipped: boolean;
};

export const DEFAULT_SCHOOL_WEEKDAYS = [1, 2, 3, 4, 5] as const;

export function scheduleDaysToWeekdayNumbers(
  scheduleDays: readonly Weekday[],
): number[] {
  const nums: number[] = [];
  for (let i = 0; i < WEEKDAYS.length; i++) {
    if (scheduleDays.includes(WEEKDAYS[i])) {
      nums.push(i);
    }
  }
  return nums.length > 0 ? nums : [...DEFAULT_SCHOOL_WEEKDAYS];
}

export function formatCourseScheduleSummary(
  scheduleDays: readonly Weekday[],
  lessonsPerDay: number,
): string {
  const days =
    scheduleDays.length === 5 &&
    ["Mon", "Tue", "Wed", "Thu", "Fri"].every((d) =>
      scheduleDays.includes(d as Weekday),
    )
      ? "Mon–Fri"
      : scheduleDays.join("/");
  const perDay = lessonsPerDay === 1 ? "1/day" : `${lessonsPerDay}/day`;
  return `${days} · ${perDay}`;
}

export function toPlannerDrafts(
  rows: PlannerLessonRow[],
): PlannerLessonDraft[] {
  return rows.map((row) => ({
    id: row.id,
    included: !row.skipped,
    dueDate: row.dueDate ?? "",
  }));
}

export function computeAutoScheduleDates(
  drafts: PlannerLessonDraft[],
  startDate: string,
  weekdays: readonly number[] = DEFAULT_SCHOOL_WEEKDAYS,
  lessonsPerDay: number = 1,
): PlannerLessonDraft[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || weekdays.length === 0) {
    return drafts;
  }
  const perDay = Math.max(1, Math.floor(lessonsPerDay));
  const allowed = new Set(weekdays);
  let cursor = parseISODate(startDate);
  let usedOnDay = 0;

  return drafts.map((draft) => {
    if (!draft.included) return draft;
    while (!allowed.has(cursor.getUTCDay())) {
      cursor = addDays(cursor, 1);
      usedOnDay = 0;
    }
    const assigned = formatISODate(cursor);
    usedOnDay += 1;
    if (usedOnDay >= perDay) {
      cursor = addDays(cursor, 1);
      usedOnDay = 0;
    }
    return {
      ...draft,
      dueDate: assigned,
    };
  });
}

export function diffPlannerDrafts(
  initial: PlannerLessonDraft[],
  current: PlannerLessonDraft[],
): PlannerLessonUpdate[] {
  const initialById = new Map(initial.map((item) => [item.id, item]));
  const updates: PlannerLessonUpdate[] = [];

  for (const item of current) {
    const prev = initialById.get(item.id);
    if (!prev) continue;
    if (prev.included !== item.included || prev.dueDate !== item.dueDate) {
      updates.push({
        lessonId: item.id,
        dueDate: item.dueDate.trim() ? item.dueDate.trim() : null,
        skipped: !item.included,
      });
    }
  }

  return updates;
}
