import { appendStudentParam } from "@/domain/student-filter";

export type ParentAlertKind = "REVIEW" | "LATE" | "RENEWAL" | "HELP";
export type StudentAlertKind = "GRADED" | "COMMENT" | "RETAKE" | "UPCOMING";
export type AlertKind = ParentAlertKind | StudentAlertKind;

export type AppAlert = {
  id: string;
  kind: AlertKind;
  panelMessage: string;
  pageMessage: string;
  viewHref: string;
};

export type ParentAlert = AppAlert & {
  kind: ParentAlertKind;
  studentId: string | null;
  studentName: string | null;
  count: number;
};

export type StudentAlert = AppAlert & {
  kind: StudentAlertKind;
};

export type StudentAlertSource = {
  graded: Array<{
    takingId: string;
    title: string;
    courseTitle: string;
    courseId: string;
    pointsEarned: number | null;
    pointsPossible: number | null;
    allowSeeGrades: boolean;
  }>;
  comments: Array<{
    takingId: string;
    title: string;
    courseTitle: string;
    commentCount: number;
  }>;
  retakes: Array<{
    takingId: string;
    title: string;
    courseTitle: string;
    attemptNumber: number;
  }>;
  upcoming: Array<{
    lessonId: string;
    courseId: string;
    title: string;
    courseTitle: string;
    dueDate: string;
  }>;
};

export function buildStudentAlerts(source: StudentAlertSource): StudentAlert[] {
  const alerts: StudentAlert[] = [];

  for (const item of source.retakes) {
    alerts.push({
      id: `retake-${item.takingId}`,
      kind: "RETAKE",
      panelMessage: `Retake available: ${item.title} (${item.courseTitle})`,
      pageMessage: `A retake (Attempt ${item.attemptNumber}) is ready for ${item.title} in ${item.courseTitle}.`,
      viewHref: `/assessment/take/${item.takingId}`,
    });
  }

  for (const item of source.comments) {
    const label = item.commentCount === 1 ? "1 comment" : `${item.commentCount} comments`;
    alerts.push({
      id: `comment-${item.takingId}`,
      kind: "COMMENT",
      panelMessage: `${label} from parent on ${item.title}`,
      pageMessage: `Your parent left ${label} on ${item.title} (${item.courseTitle}).`,
      viewHref: `/assessment/review/${item.takingId}`,
    });
  }

  for (const item of source.graded) {
    const scoreSuffix =
      item.allowSeeGrades &&
      item.pointsEarned != null &&
      item.pointsPossible != null &&
      item.pointsPossible > 0
        ? ` — ${item.pointsEarned}/${item.pointsPossible}`
        : "";
    alerts.push({
      id: `graded-${item.takingId}`,
      kind: "GRADED",
      panelMessage: `Graded: ${item.title}${scoreSuffix}`,
      pageMessage: `${item.title} in ${item.courseTitle} has been graded${scoreSuffix}.`,
      viewHref: item.allowSeeGrades
        ? `/student/gradebook/${item.courseId}`
        : `/student/assignments`,
    });
  }

  for (const item of source.upcoming) {
    alerts.push({
      id: `upcoming-${item.lessonId}-${item.dueDate}`,
      kind: "UPCOMING",
      panelMessage: `Due ${item.dueDate}: ${item.title} (${item.courseTitle})`,
      pageMessage: `${item.title} in ${item.courseTitle} is due on ${item.dueDate}.`,
      viewHref: `/courses/${item.courseId}/${item.lessonId}`,
    });
  }

  return alerts;
}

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

export type RenewalAlertInput = {
  id: string;
  title: string;
  source: "Budget" | "Course License";
  renewalDate: string;
  amountCents?: number | null;
};

export function formatCurrencyCompact(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function buildRenewalAlerts(
  renewals: ReadonlyArray<RenewalAlertInput>,
): ParentAlert[] {
  return renewals.map((renewal) => {
    const amountSuffix =
      typeof renewal.amountCents === "number" && renewal.amountCents > 0
        ? ` (${formatCurrencyCompact(renewal.amountCents)})`
        : "";
    return {
      id: `renewal-${renewal.id}`,
      kind: "RENEWAL",
      studentId: null,
      studentName: null,
      count: 1,
      panelMessage: `${renewal.title} renews ${renewal.renewalDate}${amountSuffix}`,
      pageMessage: `${renewal.source} renewal due ${renewal.renewalDate}: ${renewal.title}${amountSuffix}.`,
      viewHref: "/budget",
    };
  });
}

export function countRenewalsFromAlerts(alerts: ParentAlert[]): number {
  return alerts.filter((alert) => alert.kind === "RENEWAL").length;
}

export type HelpRequestAlertInput = {
  id: string;
  studentId: string;
  studentName: string;
  courseId: string | null;
  lessonId: string | null;
  lessonTitle: string | null;
  courseTitle: string | null;
  message: string;
};

export function buildHelpRequestAlerts(
  requests: ReadonlyArray<HelpRequestAlertInput>,
): ParentAlert[] {
  return requests.map((req) => {
    const context = req.lessonTitle
      ? `${req.courseTitle ? `${req.courseTitle}: ` : ""}${req.lessonTitle}`
      : req.courseTitle ?? "Lesson";
    const snippet =
      req.message.length > 72
        ? `${req.message.slice(0, 72).trim()}…`
        : req.message;
    const href =
      req.courseId && req.lessonId
        ? `/courses/${req.courseId}/${req.lessonId}`
        : appendStudentParam("/dashboard", req.studentId);

    return {
      id: `help-${req.id}`,
      kind: "HELP",
      studentId: req.studentId,
      studentName: req.studentName,
      count: 1,
      panelMessage: `${req.studentName} asked for help on ${context}`,
      pageMessage: `${req.studentName} needs help on ${context}: “${snippet}”`,
      viewHref: href,
    };
  });
}
