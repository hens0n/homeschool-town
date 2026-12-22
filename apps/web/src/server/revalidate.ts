import { revalidatePath } from "next/cache";

function revalidateAll(paths: ReadonlyArray<string>): void {
  for (const path of new Set(paths)) {
    revalidatePath(path);
  }
}

export function revalidateCalendarSurfaces(): void {
  revalidateAll([
    "/calendar",
    "/student/calendar",
    "/courses",
    "/assignments",
    "/dashboard",
  ]);
}

export function revalidateCourseListSurfaces(): void {
  revalidateAll([
    "/courses",
    "/student/courses",
    "/gradebook",
    "/student/gradebook",
    "/dashboard",
    "/student/dashboard",
    "/profile",
  ]);
}

export function revalidateCourseSurfaces(
  courseId: string,
  options?: {
    includePlanner?: boolean;
    includeGradebook?: boolean;
    includeCalendar?: boolean;
    includeAssignments?: boolean;
    includeReports?: boolean;
    includeStudentDashboard?: boolean;
    lessonIds?: ReadonlyArray<string>;
  },
): void {
  const paths: string[] = [
    `/courses/${courseId}`,
    `/student/courses/${courseId}`,
    "/courses",
    "/student/courses",
    "/dashboard",
  ];

  if (options?.includePlanner) {
    paths.push(`/courses/planner/${courseId}`);
  }
  if (options?.includeGradebook) {
    paths.push(
      "/gradebook",
      `/gradebook/${courseId}`,
      "/student/gradebook",
      `/student/gradebook/${courseId}`,
    );
  }
  if (options?.includeCalendar) {
    paths.push("/calendar", "/student/calendar");
  }
  if (options?.includeAssignments) {
    paths.push("/assignments", "/student/assignments");
  }
  if (options?.includeReports) {
    paths.push("/reports");
  }
  if (options?.includeStudentDashboard) {
    paths.push("/student/dashboard");
  }
  if (options?.lessonIds) {
    for (const lessonId of options.lessonIds) {
      paths.push(`/courses/${courseId}/${lessonId}`);
    }
  }

  revalidateAll(paths);
}
