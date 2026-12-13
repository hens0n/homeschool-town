export type ReportTab = "lessons" | "assignments" | "videos";
export type ReportMetric = "lessons" | "days" | "hours";
export type ReportRangeMode = "month" | "week" | "day" | "custom";

export type ReportVideoRow = {
  lessonId: string;
  title: string;
  videoTitle: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  dueDate: string;
  watchCount: number;
  watchSeconds: number;
  durationSeconds: number;
  highestCompletionPct: number;
};

export type ReportLessonRow = {
  id: string;
  title: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  dueDate: string;
  progressPercent: number;
};

export type ReportAssignmentRow = {
  takingId: string;
  title: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  dueDate: string;
  flow: string;
  gradeLabel: string;
};

export type ReportMetricSummary = {
  totalLabel: string;
  courses: {
    courseId: string;
    courseTitle: string;
    valueLabel: string;
  }[];
};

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

export function parseReportTab(raw: string | null | undefined): ReportTab {
  if (raw === "assignments" || raw === "videos") return raw;
  return "lessons";
}

export function parseReportMetric(raw: string | null | undefined): ReportMetric {
  if (raw === "days" || raw === "hours") return raw;
  return "lessons";
}

export function parseReportRangeMode(
  raw: string | null | undefined,
): ReportRangeMode {
  if (raw === "week" || raw === "day" || raw === "custom") return raw;
  return "month";
}

function addDaysUTC(iso: string, delta: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function isValidISO(raw: string | null | undefined): raw is string {
  return Boolean(raw && /^\d{4}-\d{2}-\d{2}$/.test(raw));
}

export function computeReportRange(input: {
  mode: ReportRangeMode;
  month: string;
  date?: string | null;
  from?: string | null;
  to?: string | null;
  todayISO: string;
}): {
  from: string;
  to: string;
  label: string;
  anchorDate: string;
  prevDate: string;
  nextDate: string;
} {
  const anchor = isValidISO(input.date) ? input.date : input.todayISO;

  if (input.mode === "day") {
    return {
      from: anchor,
      to: anchor,
      label: anchor,
      anchorDate: anchor,
      prevDate: addDaysUTC(anchor, -1),
      nextDate: addDaysUTC(anchor, 1),
    };
  }

  if (input.mode === "week") {
    const [y, m, d] = anchor.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const start = addDaysUTC(anchor, -dow);
    const end = addDaysUTC(start, 6);
    return {
      from: start,
      to: end,
      label: `${start} to ${end}`,
      anchorDate: anchor,
      prevDate: addDaysUTC(anchor, -7),
      nextDate: addDaysUTC(anchor, 7),
    };
  }

  if (input.mode === "custom") {
    const start = isValidISO(input.from) ? input.from : monthDateRange(input.month).from;
    const end = isValidISO(input.to) ? input.to : monthDateRange(input.month).to;
    const [from, to] = start <= end ? [start, end] : [end, start];
    return {
      from,
      to,
      label: `${from} to ${to}`,
      anchorDate: from,
      prevDate: from,
      nextDate: to,
    };
  }

  const { from, to } = monthDateRange(input.month);
  return {
    from,
    to,
    label: formatReportMonthRange(input.month),
    anchorDate: from,
    prevDate: shiftReportMonth(input.month, -1),
    nextDate: shiftReportMonth(input.month, 1),
  };
}

export function parseReportMonth(
  raw: string | null | undefined,
  fallbackISO: string,
): string {
  if (raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) {
    return raw;
  }
  return fallbackISO.slice(0, 7);
}

export function monthDateRange(month: string): { from: string; to: string } {
  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const lastDay = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    from: `${year}-${pad(monthIdx + 1)}-01`,
    to: `${year}-${pad(monthIdx + 1)}-${pad(lastDay)}`,
  };
}

export function shiftReportMonth(month: string, deltaMonths: number): string {
  const [yearStr, monthStr] = month.split("-");
  const d = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1 + deltaMonths, 1),
  );
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatReportMonthRange(month: string): string {
  const { to } = monthDateRange(month);
  const [yearStr, monthStr, lastDayStr] = to.split("-");
  const monthLabel = SHORT_MONTHS[Number(monthStr) - 1] ?? monthStr;
  return `${monthLabel} 01–${lastDayStr}, ${yearStr}`;
}

export function formatDurationMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = String(safe % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export function summarizeReportMetric(
  metric: ReportMetric,
  lessons: ReportLessonRow[],
  videos: ReportVideoRow[] = [],
): ReportMetricSummary {
  const byCourse = new Map<
    string,
    { courseTitle: string; lessons: ReportLessonRow[] }
  >();

  for (const lesson of lessons) {
    const entry = byCourse.get(lesson.courseId) ?? {
      courseTitle: lesson.courseTitle,
      lessons: [],
    };
    entry.lessons.push(lesson);
    byCourse.set(lesson.courseId, entry);
  }

  const sortedCourses = Array.from(byCourse.entries()).sort((a, b) =>
    a[1].courseTitle.localeCompare(b[1].courseTitle),
  );

  if (metric === "days") {
    const allDays = new Set(lessons.map((l) => l.dueDate));
    return {
      totalLabel: `${allDays.size} ${allDays.size === 1 ? "day" : "days"}`,
      courses: sortedCourses.map(([courseId, entry]) => {
        const courseDays = new Set(entry.lessons.map((l) => l.dueDate)).size;
        return {
          courseId,
          courseTitle: entry.courseTitle,
          valueLabel: `${courseDays} ${courseDays === 1 ? "day" : "days"}`,
        };
      }),
    };
  }

  if (metric === "hours") {
    const secondsByCourse = new Map<string, number>();
    let totalSeconds = 0;
    for (const v of videos) {
      totalSeconds += v.watchSeconds;
      secondsByCourse.set(
        v.courseId,
        (secondsByCourse.get(v.courseId) ?? 0) + v.watchSeconds,
      );
    }
    return {
      totalLabel: formatDurationMinutes(totalSeconds / 60),
      courses: sortedCourses.map(([courseId, entry]) => ({
        courseId,
        courseTitle: entry.courseTitle,
        valueLabel: formatDurationMinutes(
          (secondsByCourse.get(courseId) ?? 0) / 60,
        ),
      })),
    };
  }

  return {
    totalLabel: `${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}`,
    courses: sortedCourses.map(([courseId, entry]) => ({
      courseId,
      courseTitle: entry.courseTitle,
      valueLabel: `${entry.lessons.length} ${entry.lessons.length === 1 ? "lesson" : "lessons"}`,
    })),
  };
}
