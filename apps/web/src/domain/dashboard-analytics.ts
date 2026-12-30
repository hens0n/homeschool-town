import { formatISODate, parseISODate } from "@/domain/calendar";
import { addDaysISO, formatShortISODate } from "@/domain/dashboard";

export const DEFAULT_WEEKLY_HOURS_TARGET = 22;

export type WeeklyHoursBucket = {
  startISO: string;
  endISO: string;
  label: string;
  isCurrentWeek: boolean;
  lessonsHours: number;
  readingHours: number;
  tripsHours: number;
  activitiesHours: number;
  totalHours: number;
};

export type WeeklyHoursSummary = {
  buckets: WeeklyHoursBucket[];
  thisWeekHours: number;
  weeklyAverageHours: number;
  deltaPercent: number | null;
  targetHours: number;
  maxWeekHours: number;
  hasAnyHours: boolean;
};

export type WeeklyHoursInput = {
  todayISO: string;
  weekCount?: number;
  targetHours?: number;
  lessonEvents: ReadonlyArray<{ dateISO: string; seconds: number }>;
  videoEvents: ReadonlyArray<{ dateISO: string; seconds: number }>;
  readingEvents: ReadonlyArray<{ dateISO: string; minutes: number }>;
  tripEvents: ReadonlyArray<{ dateISO: string; hours: number }>;
  activityEvents: ReadonlyArray<{ dateISO: string; hours: number }>;
};

export function startOfWeekMondayISO(isoDate: string): string {
  const date = parseISODate(isoDate);
  const dow = date.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diff = dow === 0 ? -6 : 1 - dow;
  date.setUTCDate(date.getUTCDate() + diff);
  return formatISODate(date);
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatHoursLabel(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return "0h";
  const rounded = round1(hours);
  return Number.isInteger(rounded) ? `${rounded}h` : `${rounded.toFixed(1)}h`;
}

export function buildWeeklyInstructionalHours(
  input: WeeklyHoursInput,
): WeeklyHoursSummary {
  const weekCount = Math.max(1, input.weekCount ?? 7);
  const targetHours = input.targetHours ?? DEFAULT_WEEKLY_HOURS_TARGET;
  const currentMonday = startOfWeekMondayISO(input.todayISO);

  const buckets: WeeklyHoursBucket[] = [];
  const indexByMonday = new Map<string, number>();

  for (let i = weekCount - 1; i >= 0; i -= 1) {
    const startISO = addDaysISO(currentMonday, -7 * i);
    const endISO = addDaysISO(startISO, 6);
    const isCurrentWeek = i === 0;
    indexByMonday.set(startISO, buckets.length);
    buckets.push({
      startISO,
      endISO,
      label: isCurrentWeek ? "This Wk" : formatShortISODate(startISO),
      isCurrentWeek,
      lessonsHours: 0,
      readingHours: 0,
      tripsHours: 0,
      activitiesHours: 0,
      totalHours: 0,
    });
  }

  const getBucket = (dateISO: string): WeeklyHoursBucket | null => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return null;
    const monday = startOfWeekMondayISO(dateISO);
    const idx = indexByMonday.get(monday);
    return idx == null ? null : buckets[idx];
  };

  for (const event of input.lessonEvents) {
    if (!Number.isFinite(event.seconds) || event.seconds <= 0) continue;
    const bucket = getBucket(event.dateISO);
    if (bucket) bucket.lessonsHours += event.seconds / 3600;
  }

  for (const event of input.videoEvents) {
    if (!Number.isFinite(event.seconds) || event.seconds <= 0) continue;
    const bucket = getBucket(event.dateISO);
    if (bucket) bucket.lessonsHours += event.seconds / 3600;
  }

  for (const event of input.readingEvents) {
    if (!Number.isFinite(event.minutes) || event.minutes <= 0) continue;
    const bucket = getBucket(event.dateISO);
    if (bucket) bucket.readingHours += event.minutes / 60;
  }

  for (const event of input.tripEvents) {
    if (!Number.isFinite(event.hours) || event.hours <= 0) continue;
    const bucket = getBucket(event.dateISO);
    if (bucket) bucket.tripsHours += event.hours;
  }

  for (const event of input.activityEvents) {
    if (!Number.isFinite(event.hours) || event.hours <= 0) continue;
    const bucket = getBucket(event.dateISO);
    if (bucket) bucket.activitiesHours += event.hours;
  }

  let totalSum = 0;
  let maxWeekHours = 0;
  for (const bucket of buckets) {
    bucket.lessonsHours = round1(bucket.lessonsHours);
    bucket.readingHours = round1(bucket.readingHours);
    bucket.tripsHours = round1(bucket.tripsHours);
    bucket.activitiesHours = round1(bucket.activitiesHours);
    bucket.totalHours = round1(
      bucket.lessonsHours +
        bucket.readingHours +
        bucket.tripsHours +
        bucket.activitiesHours,
    );
    totalSum += bucket.totalHours;
    if (bucket.totalHours > maxWeekHours) {
      maxWeekHours = bucket.totalHours;
    }
  }

  const thisWeekHours = buckets[buckets.length - 1]?.totalHours ?? 0;
  const priorBuckets = buckets.slice(0, -1);
  const priorSum = priorBuckets.reduce((sum, b) => sum + b.totalHours, 0);
  const weeklyAverageHours =
    buckets.length > 0 ? round1(totalSum / buckets.length) : 0;
  const priorAvg =
    priorBuckets.length > 0 ? priorSum / priorBuckets.length : 0;
  const deltaPercent =
    priorAvg > 0
      ? Math.round(((thisWeekHours - priorAvg) / priorAvg) * 100)
      : null;

  return {
    buckets,
    thisWeekHours,
    weeklyAverageHours,
    deltaPercent,
    targetHours,
    maxWeekHours,
    hasAnyHours: totalSum > 0,
  };
}

export type GradeTrendRecord = {
  studentId: string;
  studentName: string;
  dateISO: string;
  pointsEarned: number;
  pointsPossible: number;
};

export type GradeTrendStudentSeries = {
  studentId: string;
  studentName: string;
  points: Array<number | null>;
  latestPercent: number | null;
  deltaPercent: number | null;
};

export type GradeTrendSummary = {
  labels: string[];
  weekEnds: string[];
  series: GradeTrendStudentSeries[];
  overallDeltaPercent: number | null;
  minPercent: number;
  maxPercent: number;
  hasAnyData: boolean;
};

export function buildGradeTrendSeries(input: {
  todayISO: string;
  weekCount?: number;
  students: ReadonlyArray<{ id: string; name: string }>;
  records: ReadonlyArray<GradeTrendRecord>;
}): GradeTrendSummary {
  const weekCount = Math.max(2, input.weekCount ?? 8);
  const currentMonday = startOfWeekMondayISO(input.todayISO);

  const weekEnds: string[] = [];
  const labels: string[] = [];
  for (let i = weekCount - 1; i >= 0; i -= 1) {
    const startISO = addDaysISO(currentMonday, -7 * i);
    const endISO = addDaysISO(startISO, 6);
    weekEnds.push(endISO);
    labels.push(i === 0 ? "Now" : formatShortISODate(startISO));
  }

  let globalMin = 100;
  let globalMax = 0;
  let hasAnyData = false;
  const deltas: number[] = [];

  const series: GradeTrendStudentSeries[] = input.students.map((student) => {
    const studentRecords = input.records.filter(
      (r) => r.studentId === student.id && r.pointsPossible > 0,
    );
    const points = weekEnds.map((endISO) => {
      let earned = 0;
      let possible = 0;
      for (const rec of studentRecords) {
        if (rec.dateISO <= endISO) {
          earned += rec.pointsEarned;
          possible += rec.pointsPossible;
        }
      }
      if (possible <= 0) return null;
      const pct = Math.min(100, Math.max(0, Math.round((earned / possible) * 100)));
      hasAnyData = true;
      if (pct < globalMin) globalMin = pct;
      if (pct > globalMax) globalMax = pct;
      return pct;
    });

    const nonNull = points.filter((p): p is number => p != null);
    const latestPercent = nonNull.length > 0 ? nonNull[nonNull.length - 1] : null;
    const firstPercent = nonNull.length > 1 ? nonNull[0] : null;
    const deltaPercent =
      latestPercent != null && firstPercent != null
        ? latestPercent - firstPercent
        : null;
    if (deltaPercent != null) deltas.push(deltaPercent);

    return {
      studentId: student.id,
      studentName: student.name,
      points,
      latestPercent,
      deltaPercent,
    };
  });

  const overallDeltaPercent =
    deltas.length > 0
      ? Math.round(deltas.reduce((sum, d) => sum + d, 0) / deltas.length)
      : null;

  const minPercent = hasAnyData
    ? Math.max(0, Math.floor((globalMin - 8) / 5) * 5)
    : 60;
  const maxPercent = hasAnyData
    ? Math.min(100, Math.ceil((globalMax + 4) / 5) * 5)
    : 100;

  return {
    labels,
    weekEnds,
    series,
    overallDeltaPercent,
    minPercent,
    maxPercent: maxPercent <= minPercent ? Math.min(100, minPercent + 20) : maxPercent,
    hasAnyData,
  };
}

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function formatLongISODate(isoDate: string): string {
  const date = parseISODate(isoDate);
  const weekday = WEEKDAY_NAMES[date.getUTCDay()] ?? "";
  return `${weekday}, ${formatShortISODate(isoDate)}`;
}

export function buildContextualDailySummary(input: {
  todayISO: string;
  readyToGradeCount: number;
  renewalCount: number;
  thisWeekHours: number;
  lateCount: number;
}): string {
  const parts: string[] = [formatLongISODate(input.todayISO)];

  if (input.readyToGradeCount > 0) {
    parts.push(
      input.readyToGradeCount === 1
        ? "1 item to grade"
        : `${input.readyToGradeCount} items to grade`,
    );
  }

  if (input.thisWeekHours > 0) {
    parts.push(`${formatHoursLabel(input.thisWeekHours)} logged this week`);
  }

  if (input.renewalCount > 0) {
    parts.push(
      input.renewalCount === 1
        ? "1 upcoming renewal"
        : `${input.renewalCount} upcoming renewals`,
    );
  }

  if (input.lateCount > 0) {
    parts.push(
      input.lateCount === 1 ? "1 overdue item" : `${input.lateCount} overdue items`,
    );
  }

  if (parts.length === 1) {
    parts.push("All caught up — overview of student progress and upcoming work");
  }

  return parts.join(" · ");
}
