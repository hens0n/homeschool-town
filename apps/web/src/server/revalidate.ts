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

export function revalidateAlertSurfaces(): void {
  revalidateAll([
    "/alerts",
    "/student/alerts",
    "/dashboard",
    "/student/dashboard",
    "/assignments",
    "/courses",
    "/calendar",
  ]);
}

export function revalidateGradingSurfaces(courseId?: string): void {
  const paths: string[] = [
    "/assignments",
    "/student/assignments",
    "/gradebook",
    "/student/gradebook",
    "/dashboard",
    "/student/dashboard",
    "/reports",
    "/alerts",
  ];
  if (courseId) {
    paths.push(`/gradebook/${courseId}`, `/student/gradebook/${courseId}`);
  }
  revalidateAll(paths);
}

export function revalidateGradebookCourseSurfaces(
  courseId: string,
  options?: {
    includeCourse?: boolean;
    includeTranscript?: boolean;
  },
): void {
  const paths: string[] = [
    `/gradebook/${courseId}`,
    `/student/gradebook/${courseId}`,
    "/gradebook",
    "/student/gradebook",
  ];
  if (options?.includeCourse) {
    paths.push(`/courses/${courseId}`);
  }
  if (options?.includeTranscript) {
    paths.push("/profile/transcript");
  }
  revalidateAll(paths);
}

export function revalidateNotesSurfaces(courseId?: string | null): void {
  const paths: string[] = ["/notes", "/student/notes"];
  if (courseId) {
    paths.push(`/courses/${courseId}`, `/student/courses/${courseId}`);
  } else {
    paths.push("/courses", "/student/courses");
  }
  revalidateAll(paths);
}

export function revalidateLibrarySurfaces(bookId?: string): void {
  const paths: string[] = ["/etextbooks"];
  if (bookId) {
    paths.push(`/etextbooks/reader/${bookId}`);
  }
  revalidateAll(paths);
}

export function revalidatePlannerSurfaces(): void {
  revalidateAll([
    "/planner",
    "/profile/transcript",
    "/profile/transcript/service-log",
    "/logs",
  ]);
}

export function revalidateSchoolYearSurfaces(): void {
  revalidateAll(["/profile", "/courses"]);
}

export function revalidateVideoSurfaces(
  courseId: string,
  lessonId: string,
): void {
  revalidateAll([`/courses/${courseId}/${lessonId}`, "/reports"]);
}

export function revalidateStudentRosterSurfaces(options?: {
  studentId?: string;
  includeReportsAndAlerts?: boolean;
}): void {
  const paths: string[] = [
    "/profile",
    "/dashboard",
    "/courses",
    "/assignments",
    "/gradebook",
    "/calendar",
  ];
  if (options?.studentId) {
    paths.push(`/profile/student/${options.studentId}`);
  }
  if (options?.includeReportsAndAlerts) {
    paths.push("/reports", "/alerts");
  }
  revalidateAll(paths);
}

export function revalidateStudentProfileSurfaces(
  studentId: string,
  options?: { includeStudentAssignments?: boolean },
): void {
  const paths: string[] = [`/profile/student/${studentId}`];
  if (options?.includeStudentAssignments) {
    paths.push("/student/assignments");
  }
  revalidateAll(paths);
}

export function revalidateProfileSurfaces(options?: {
  includeLayout?: boolean;
  includeDashboards?: boolean;
  includeWizard?: boolean;
  includeEntitlements?: boolean;
}): void {
  if (options?.includeLayout) {
    revalidatePath("/", "layout");
  }
  const paths: string[] = ["/profile"];
  if (options?.includeDashboards) {
    paths.push("/dashboard", "/student/dashboard");
  }
  if (options?.includeWizard) {
    paths.push("/wizard", "/dashboard");
  }
  if (options?.includeEntitlements) {
    paths.push("/etextbooks", "/courses");
  }
  revalidateAll(paths);
}
