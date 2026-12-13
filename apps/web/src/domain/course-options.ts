import { addDays, formatISODate, parseISODate } from "@/domain/calendar";

export const COURSE_GRADE_SCALES = [
  { value: "10-point", label: "10 point" },
  { value: "7-point", label: "7 point" },
] as const;

export type CourseGradeScale = (typeof COURSE_GRADE_SCALES)[number]["value"];

export const DAILY_ORDER_OPTIONS = [
  { value: 1, label: "First" },
  { value: 2, label: "Second" },
  { value: 3, label: "Third" },
  { value: 4, label: "Fourth" },
  { value: 5, label: "Fifth" },
  { value: 6, label: "Sixth" },
  { value: 7, label: "Seventh" },
  { value: 8, label: "Eighth" },
  { value: 9, label: "Ninth" },
  { value: 10, label: "Tenth" },
] as const;

export function formatDailyOrder(order: number): string {
  const match = DAILY_ORDER_OPTIONS.find((opt) => opt.value === order);
  return match ? match.label : `#${order}`;
}

export const COURSE_COLORS = [
  {
    value: "raspberry",
    label: "Raspberry",
    swatchClass: "bg-rose-600",
    chipClass:
      "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
    chipLinkHoverClass: "hover:bg-rose-100 dark:hover:bg-rose-900",
    chipButtonClass:
      "text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900",
  },
  {
    value: "blue",
    label: "Blue",
    swatchClass: "bg-blue-600",
    chipClass:
      "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
    chipLinkHoverClass: "hover:bg-blue-100 dark:hover:bg-blue-900",
    chipButtonClass:
      "text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900",
  },
  {
    value: "indigo",
    label: "Indigo",
    swatchClass: "bg-indigo-600",
    chipClass:
      "bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200",
    chipLinkHoverClass: "hover:bg-indigo-100 dark:hover:bg-indigo-900",
    chipButtonClass:
      "text-indigo-700 hover:bg-indigo-100 dark:text-indigo-300 dark:hover:bg-indigo-900",
  },
  {
    value: "teal",
    label: "Teal",
    swatchClass: "bg-teal-600",
    chipClass:
      "bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-200",
    chipLinkHoverClass: "hover:bg-teal-100 dark:hover:bg-teal-900",
    chipButtonClass:
      "text-teal-700 hover:bg-teal-100 dark:text-teal-300 dark:hover:bg-teal-900",
  },
  {
    value: "emerald",
    label: "Emerald",
    swatchClass: "bg-emerald-600",
    chipClass:
      "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
    chipLinkHoverClass: "hover:bg-emerald-100 dark:hover:bg-emerald-900",
    chipButtonClass:
      "text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900",
  },
  {
    value: "amber",
    label: "Amber",
    swatchClass: "bg-amber-500",
    chipClass:
      "bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
    chipLinkHoverClass: "hover:bg-amber-100 dark:hover:bg-amber-900",
    chipButtonClass:
      "text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900",
  },
  {
    value: "orange",
    label: "Orange",
    swatchClass: "bg-orange-500",
    chipClass:
      "bg-orange-50 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
    chipLinkHoverClass: "hover:bg-orange-100 dark:hover:bg-orange-900",
    chipButtonClass:
      "text-orange-700 hover:bg-orange-100 dark:text-orange-300 dark:hover:bg-orange-900",
  },
  {
    value: "coral",
    label: "Coral",
    swatchClass: "bg-red-500",
    chipClass: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200",
    chipLinkHoverClass: "hover:bg-red-100 dark:hover:bg-red-900",
    chipButtonClass:
      "text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900",
  },
  {
    value: "purple",
    label: "Purple",
    swatchClass: "bg-purple-600",
    chipClass:
      "bg-purple-50 text-purple-800 dark:bg-purple-950 dark:text-purple-200",
    chipLinkHoverClass: "hover:bg-purple-100 dark:hover:bg-purple-900",
    chipButtonClass:
      "text-purple-700 hover:bg-purple-100 dark:text-purple-300 dark:hover:bg-purple-900",
  },
  {
    value: "slate",
    label: "Slate",
    swatchClass: "bg-slate-600",
    chipClass:
      "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
    chipLinkHoverClass: "hover:bg-slate-200 dark:hover:bg-slate-700",
    chipButtonClass:
      "text-slate-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700",
  },
] as const;

export type CourseColor = (typeof COURSE_COLORS)[number]["value"];

export function getCourseColorMeta(color: string | null | undefined) {
  return (
    COURSE_COLORS.find((c) => c.value === color) ??
    COURSE_COLORS.find((c) => c.value === "blue")!
  );
}

export const SCHEDULE_TYPES = [
  { value: "same_every_week", label: "Same schedule every week" },
  { value: "alternating_weeks", label: "Alternating weeks" },
  { value: "custom", label: "Custom" },
] as const;

export type ScheduleType = (typeof SCHEDULE_TYPES)[number]["value"];

export const WEEKDAYS = [
  "Sun",
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

const WEEKDAY_SET = new Set<string>(WEEKDAYS);

export function parseScheduleDays(raw: string | null | undefined): Weekday[] {
  if (!raw) return [];
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is Weekday => WEEKDAY_SET.has(s));
  // Preserve canonical Sun..Sat order without duplicates
  return WEEKDAYS.filter((day) => parts.includes(day));
}

export function serializeScheduleDays(days: Weekday[]): string {
  return WEEKDAYS.filter((day) => days.includes(day)).join(",");
}

export const LESSONS_PER_DAY_OPTIONS = [1, 2, 3, 4, 5] as const;

export function formatLessonsPerDay(count: number): string {
  return count === 1 ? "1 Lesson Per Day" : `${count} Lessons Per Day`;
}

export const REPORT_PERIOD_TYPES = [
  { value: "semester", label: "Semester", count: 2, itemPrefix: "Semester" },
  { value: "quarter", label: "Quarter", count: 4, itemPrefix: "Quarter" },
  { value: "trimester", label: "Trimester", count: 3, itemPrefix: "Trimester" },
  { value: "summer", label: "Summer", count: 1, itemPrefix: "Summer" },
  { value: "none", label: "None", count: 0, itemPrefix: "" },
] as const;

export type ReportPeriodType = (typeof REPORT_PERIOD_TYPES)[number]["value"];

export function getReportPeriodMeta(type: string | null | undefined) {
  return (
    REPORT_PERIOD_TYPES.find((t) => t.value === type) ??
    REPORT_PERIOD_TYPES[0]
  );
}

export function parseReportPeriodEndDates(
  json: string | null | undefined,
): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((v) => (typeof v === "string" ? v : ""));
  } catch {
    return [];
  }
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Computes the projected end date (ISO YYYY-MM-DD) for a course given its
 * start date, active days of week, lessons per day, and total lessons.
 */
export function computeProjectedEndDate(input: {
  startDate: string | null;
  scheduleDays: Weekday[];
  lessonsPerDay: number;
  totalLessons: number;
  scheduleType?: ScheduleType | string;
}): string | null {
  if (
    !input.startDate ||
    !ISO_DATE_RE.test(input.startDate) ||
    input.scheduleDays.length === 0 ||
    input.lessonsPerDay < 1 ||
    input.totalLessons <= 0
  ) {
    return null;
  }

  const activeDayIndices = new Set(
    input.scheduleDays.map((d) => WEEKDAYS.indexOf(d)),
  );
  const start = parseISODate(input.startDate);
  const alternating = input.scheduleType === "alternating_weeks";

  let remaining = input.totalLessons;
  let current = start;
  // Cap at 5 years to prevent infinite loops on bad input
  const maxDays = 365 * 5;
  for (let offset = 0; offset < maxDays; offset++) {
    const weekIndex = Math.floor(offset / 7);
    const isActiveWeek = !alternating || weekIndex % 2 === 0;
    if (isActiveWeek && activeDayIndices.has(current.getUTCDay())) {
      remaining -= input.lessonsPerDay;
      if (remaining <= 0) {
        return formatISODate(current);
      }
    }
    current = addDays(current, 1);
  }
  return null;
}

/**
 * Evenly splits [startDate, projectedEndDate] into `count` report periods
 * and returns the estimated end date (ISO YYYY-MM-DD) for each period.
 */
export function estimateReportPeriodEndDates(input: {
  startDate: string | null;
  projectedEndDate: string | null;
  reportPeriodType: ReportPeriodType | string;
}): string[] {
  const meta = getReportPeriodMeta(input.reportPeriodType);
  if (meta.count === 0) return [];
  if (
    !input.startDate ||
    !input.projectedEndDate ||
    !ISO_DATE_RE.test(input.startDate) ||
    !ISO_DATE_RE.test(input.projectedEndDate)
  ) {
    return Array.from({ length: meta.count }, () => "");
  }

  const startMs = parseISODate(input.startDate).getTime();
  const endMs = parseISODate(input.projectedEndDate).getTime();
  if (endMs < startMs) {
    return Array.from({ length: meta.count }, () => input.projectedEndDate!);
  }

  const totalDays = Math.round((endMs - startMs) / (1000 * 60 * 60 * 24));
  const startDateObj = parseISODate(input.startDate);

  return Array.from({ length: meta.count }, (_, idx) => {
    if (idx === meta.count - 1) return input.projectedEndDate!;
    const offset = Math.round(((idx + 1) * totalDays) / meta.count);
    return formatISODate(addDays(startDateObj, offset));
  });
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Formats "2027-05-06" as "May 06 2027". */
export function formatLongCourseDate(iso: string | null | undefined): string {
  if (!iso || !ISO_DATE_RE.test(iso)) return "—";
  const [y, m, d] = iso.split("-");
  const monthName = SHORT_MONTHS[Number(m) - 1];
  if (!monthName) return "—";
  return `${monthName} ${d} ${y}`;
}
