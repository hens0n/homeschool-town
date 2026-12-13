import { courseWeekLabel, courseWeekNumbers } from "@/domain/courses";
import { formatCurrentGrade } from "@/domain/gradebook";

export type CourseProgressOverviewRow = {
  id: string;
  title: string;
  studentName: string;
  href: string;
  weekLabel: string | null;
  gradeLabel: string;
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
  return {
    id: input.id,
    title: input.title,
    studentName: input.studentName,
    href: `${prefix}/${input.id}`,
    weekLabel: week ? courseWeekLabel(week.current, week.total) : null,
    gradeLabel: formatCurrentGrade(input.gradePercent),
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
