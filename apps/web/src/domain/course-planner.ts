import { addDays, formatISODate, parseISODate } from "./calendar";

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
): PlannerLessonDraft[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || weekdays.length === 0) {
    return drafts;
  }
  const allowed = new Set(weekdays);
  let cursor = parseISODate(startDate);

  return drafts.map((draft) => {
    if (!draft.included) return draft;
    while (!allowed.has(cursor.getUTCDay())) {
      cursor = addDays(cursor, 1);
    }
    const assigned = formatISODate(cursor);
    cursor = addDays(cursor, 1);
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
