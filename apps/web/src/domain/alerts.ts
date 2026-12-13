import { appendStudentParam } from "@/domain/student-filter";

export type ParentAlertKind = "REVIEW" | "LATE";

export type ParentAlert = {
  id: string;
  kind: ParentAlertKind;
  studentId: string;
  studentName: string;
  count: number;
  panelMessage: string;
  pageMessage: string;
  viewHref: string;
};

export type StudentAlertCounts = {
  studentId: string;
  studentName: string;
  readyForReviewCount: number;
  lateLessonCount: number;
};

export function countLateLessons(
  lessons: Array<{ dueDate: string | null; progressPercent: number | null }>,
  todayISO: string,
): number {
  return lessons.filter(
    (lesson) =>
      lesson.dueDate != null &&
      lesson.dueDate < todayISO &&
      lesson.progressPercent !== 100,
  ).length;
}

export function buildParentAlerts(
  students: StudentAlertCounts[],
): ParentAlert[] {
  const reviewAlerts: ParentAlert[] = [];
  const lateAlerts: ParentAlert[] = [];

  for (const student of students) {
    if (student.readyForReviewCount > 0) {
      const n = student.readyForReviewCount;
      reviewAlerts.push({
        id: `review-${student.studentId}`,
        kind: "REVIEW",
        studentId: student.studentId,
        studentName: student.studentName,
        count: n,
        panelMessage:
          n === 1
            ? `1 item from ${student.studentName} ready for review`
            : `${n} items from ${student.studentName} ready for review`,
        pageMessage:
          n === 1
            ? `${student.studentName} has 1 assignment ready for review.`
            : `${student.studentName} has ${n} assignments ready for review.`,
        viewHref: appendStudentParam("/assignments", student.studentId),
      });
    }

    if (student.lateLessonCount > 0) {
      const n = student.lateLessonCount;
      lateAlerts.push({
        id: `late-${student.studentId}`,
        kind: "LATE",
        studentId: student.studentId,
        studentName: student.studentName,
        count: n,
        panelMessage:
          n === 1
            ? `1 late lesson for ${student.studentName}`
            : `${n} late lessons for ${student.studentName}`,
        pageMessage:
          n === 1
            ? `${student.studentName} has 1 late lesson.`
            : `${student.studentName} has ${n} late lessons.`,
        viewHref: appendStudentParam("/dashboard", student.studentId),
      });
    }
  }

  return [...reviewAlerts, ...lateAlerts];
}

export function emptyAlertsMessage(): string {
  return "No alerts";
}

export function countReadyForReviewFromAlerts(alerts: ParentAlert[]): number {
  return alerts.reduce(
    (sum, alert) => (alert.kind === "REVIEW" ? sum + alert.count : sum),
    0,
  );
}

export function formatLateLessonsLabel(count: number): string | null {
  if (count <= 0) return null;
  return count === 1 ? "1 late lesson" : `${count} late lessons`;
}
