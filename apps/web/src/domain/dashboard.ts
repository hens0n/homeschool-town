import { courseWeekLabel, courseWeekNumbers } from "@/domain/courses";
import { formatCurrentGrade } from "@/domain/gradebook";

export type CourseProgressOverviewRow = {
  id: string;
  title: string;
  studentName: string;
  href: string;
  weekLabel: string | null;
  gradeLabel: string;
  gradePercent: number | null;
  completedLessons: number;
  totalLessons: number;
};

export function courseProgressOverviewRow(input: {
  id: string;
  title: string;
  studentName: string;
  lessons: Array<{ progressPercent: number | null }>;
  gradePercent: number | null;
  hrefPrefix?: string;
}): CourseProgressOverviewRow {
  const week = courseWeekNumbers(input.lessons);
  const prefix = input.hrefPrefix ?? "/courses";
  const completedLessons = input.lessons.filter(
    (lesson) => lesson.progressPercent === 100,
  ).length;
  return {
    id: input.id,
    title: input.title,
    studentName: input.studentName,
    href: `${prefix}/${input.id}`,
    weekLabel: week ? courseWeekLabel(week.current, week.total) : null,
    gradeLabel: formatCurrentGrade(input.gradePercent),
    gradePercent: input.gradePercent,
    completedLessons,
    totalLessons: input.lessons.length,
  };
}

export function selectUpcomingLessons<
  T extends { dueDate: string | null; progressPercent: number | null },
>(lessons: T[], todayISO: string): T[] {
  return lessons
    .filter(
      (lesson) =>
        lesson.dueDate != null &&
        lesson.dueDate >= todayISO &&
        lesson.progressPercent !== 100,
    )
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
}

export function emptyUpcomingLessonsMessage(): string {
  return "No upcoming lessons";
}

export function computeAverageGrade(grades: Array<number | null>): {
  percent: number | null;
  label: string;
} {
  const valid = grades.filter(
    (g): g is number => typeof g === "number" && Number.isFinite(g),
  );
  if (valid.length === 0) {
    return { percent: null, label: "—" };
  }
  const avg = Math.round(
    valid.reduce((sum, value) => sum + value, 0) / valid.length,
  );
  return { percent: avg, label: formatCurrentGrade(avg) };
}

export function computeCompletionPercent(
  completed: number,
  total: number,
): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((completed / total) * 100)));
}

export type StudentSnapshotRow = {
  studentId: string;
  studentName: string;
  courseCount: number;
  completedLessons: number;
  totalLessons: number;
  completionPercent: number;
  averageGradeLabel: string;
  readyForReviewCount: number;
  lateLessonCount: number;
  filterHref: string;
  profileHref: string;
};

export function buildStudentSnapshot(input: {
  studentId: string;
  studentName: string;
  courses: Array<{
    gradePercent: number | null;
    completedLessons: number;
    totalLessons: number;
  }>;
  readyForReviewCount: number;
  lateLessonCount: number;
}): StudentSnapshotRow {
  const completedLessons = input.courses.reduce(
    (sum, c) => sum + c.completedLessons,
    0,
  );
  const totalLessons = input.courses.reduce(
    (sum, c) => sum + c.totalLessons,
    0,
  );
  const avg = computeAverageGrade(input.courses.map((c) => c.gradePercent));

  return {
    studentId: input.studentId,
    studentName: input.studentName,
    courseCount: input.courses.length,
    completedLessons,
    totalLessons,
    completionPercent: computeCompletionPercent(completedLessons, totalLessons),
    averageGradeLabel: avg.label,
    readyForReviewCount: input.readyForReviewCount,
    lateLessonCount: input.lateLessonCount,
    filterHref: `/dashboard?student=${encodeURIComponent(input.studentId)}`,
    profileHref: `/profile/student/${encodeURIComponent(input.studentId)}`,
  };
}

export function selectUpcomingEvents<T extends { eventDate: string; title: string }>(
  events: T[],
  todayISO: string,
  limit = 5,
): T[] {
  return events
    .filter((event) => event.eventDate >= todayISO)
    .sort(
      (a, b) =>
        a.eventDate.localeCompare(b.eventDate) ||
        a.title.localeCompare(b.title),
    )
    .slice(0, limit);
}

const MONTH_ABBR = [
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

export function formatShortISODate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const monthIndex = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (
    !Number.isInteger(monthIndex) ||
    monthIndex < 0 ||
    monthIndex > 11 ||
    !Number.isInteger(day) ||
    day < 1 ||
    day > 31
  ) {
    return isoDate;
  }
  return `${MONTH_ABBR[monthIndex]} ${day}`;
}

export function formatReadingTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "Not started";
  const totalMinutes = Math.floor(seconds / 60);
  if (totalMinutes < 1) return "< 1m read";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m read`;
  return minutes === 0 ? `${hours}h read` : `${hours}h ${minutes}m read`;
}

export function truncateNotePreview(body: string, maxLength = 110): string {
  const normalized = body.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) return normalized;
  return `${normalized.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
