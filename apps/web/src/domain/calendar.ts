/** Parse YYYY-MM-DD as UTC noon to avoid DST edge shifts. */
export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/** Monday-start week containing `date`. */
export function startOfWeek(date: Date): Date {
  const day = date.getUTCDay(); // 0 Sun … 6 Sat
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(date, offset);
}

export function endOfWeek(date: Date): Date {
  return addDays(startOfWeek(date), 6);
}

export function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 12));
}

export function endOfMonth(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0, 12),
  );
}

export type CalendarView = "week" | "month" | "day" | "agenda";

export function parseCalendarView(raw: string | undefined): CalendarView {
  if (raw === "month" || raw === "day" || raw === "agenda") return raw;
  return "week";
}

export function shiftFocus(
  isoDate: string,
  view: CalendarView,
  direction: -1 | 1,
): string {
  const date = parseISODate(isoDate);
  if (view === "week") {
    return formatISODate(addDays(date, direction * 7));
  }
  if (view === "day") {
    return formatISODate(addDays(date, direction));
  }
  const shifted = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + direction, 1, 12),
  );
  return formatISODate(shifted);
}

export function rangeForView(
  isoDate: string,
  view: CalendarView,
): { from: string; to: string } {
  const date = parseISODate(isoDate);
  if (view === "day") {
    return { from: isoDate, to: isoDate };
  }
  if (view === "week") {
    return {
      from: formatISODate(startOfWeek(date)),
      to: formatISODate(endOfWeek(date)),
    };
  }
  return {
    from: formatISODate(startOfMonth(date)),
    to: formatISODate(endOfMonth(date)),
  };
}

export function calendarViewTitle(isoDate: string, view: CalendarView): string {
  const date = parseISODate(isoDate);
  if (view === "day") {
    return date.toLocaleString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
  }
  if (view === "agenda") {
    const monthYear = date.toLocaleString("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
    return `${monthYear} Agenda`;
  }
  if (view === "week") {
    return `Week of ${rangeForView(isoDate, "week").from}`;
  }
  return date.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Keep the current view and jump focus to a chosen date. */
export function calendarGoToDateHref(input: {
  pathname: string;
  view: CalendarView;
  date: string;
  studentId?: string | null;
  showSkipped?: boolean;
}): string | null {
  if (!ISO_DATE.test(input.date)) return null;
  const params = new URLSearchParams({
    view: input.view,
    date: input.date,
  });
  if (input.studentId) params.set("student", input.studentId);
  if (input.showSkipped) params.set("skipped", "1");
  return `${input.pathname}?${params.toString()}`;
}

export function filterCalendarChips<T extends { skipped: boolean }>(
  chips: T[],
  showSkipped: boolean,
): T[] {
  if (showSkipped) return chips;
  return chips.filter((chip) => !chip.skipped);
}

/** Days to render for month grid (full weeks Mon–Sun covering the month). */
export function monthGridDays(isoDate: string): string[] {
  const monthStart = startOfMonth(parseISODate(isoDate));
  const gridStart = startOfWeek(monthStart);
  const monthEnd = endOfMonth(parseISODate(isoDate));
  const gridEnd = endOfWeek(monthEnd);
  const days: string[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) {
    days.push(formatISODate(d));
  }
  return days;
}

export function weekDays(isoDate: string): string[] {
  const start = startOfWeek(parseISODate(isoDate));
  return Array.from({ length: 7 }, (_, i) => formatISODate(addDays(start, i)));
}

/** Lesson is skipped when it has takings and every taking is Skipped. */
export function lessonIsSkipped(
  statuses: Array<{ status: string }>,
): boolean {
  return (
    statuses.length > 0 && statuses.every((row) => row.status === "Skipped")
  );
}

export type DayWorkloadLevel = "empty" | "light" | "balanced" | "heavy";

export type DayWorkloadSummary = {
  totalMinutes: number;
  label: string;
  level: DayWorkloadLevel;
  percent: number;
};

export const DEFAULT_LESSON_ESTIMATED_MINUTES = 35;

export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function computeDayWorkload(
  chips: ReadonlyArray<{ estimatedMinutes?: number | null; skipped?: boolean }>,
  dailyTargetMinutes: number = 210,
): DayWorkloadSummary {
  const totalMinutes = chips.reduce((sum, chip) => {
    if (chip.skipped) return sum;
    const mins =
      typeof chip.estimatedMinutes === "number" && chip.estimatedMinutes > 0
        ? chip.estimatedMinutes
        : DEFAULT_LESSON_ESTIMATED_MINUTES;
    return sum + mins;
  }, 0);

  if (totalMinutes === 0) {
    return { totalMinutes: 0, label: "0m", level: "empty", percent: 0 };
  }

  const safeTarget = Math.max(60, dailyTargetMinutes);
  const percent = Math.min(100, Math.round((totalMinutes / safeTarget) * 100));
  const level: DayWorkloadLevel =
    totalMinutes > safeTarget * 1.15
      ? "heavy"
      : totalMinutes >= safeTarget * 0.5
        ? "balanced"
        : "light";

  return {
    totalMinutes,
    label: formatDurationMinutes(totalMinutes),
    level,
    percent,
  };
}

export function diffISODays(fromISO: string, toISO: string): number {
  const from = parseISODate(fromISO);
  const to = parseISODate(toISO);
  return Math.round((to.getTime() - from.getTime()) / 86_400_000);
}
