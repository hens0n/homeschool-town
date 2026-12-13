import { filterGradebookByTitle } from "@/domain/gradebook";

export function emptyAvailableAssessmentsMessage(): string {
  return "No available assessments.";
}

export function availableAssessmentActionLabel(): string {
  return "Start Task";
}

export function availableAssessmentCourses(
  rows: Array<{ courseTitle: string }>,
): string[] {
  return [...new Set(rows.map((row) => row.courseTitle))].sort((a, b) =>
    a.localeCompare(b),
  );
}

export function filterAvailableAssessments<
  T extends { title: string; courseTitle: string },
>(rows: T[], query: string, courseTitle: string): T[] {
  const byCourse = courseTitle
    ? rows.filter((row) => row.courseTitle === courseTitle)
    : rows;
  return filterGradebookByTitle(byCourse, query);
}
