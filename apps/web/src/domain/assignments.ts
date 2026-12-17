import type {
  AssignmentsTab,
  GradebookTab,
  StudentAllAssignmentsTab,
} from "@/domain/types";

const GRADEABLE_FLOWS = new Set(["OnlineAssessment", "EcontentTask"]);

export function isGradeableFlow(flow: string): boolean {
  return GRADEABLE_FLOWS.has(flow);
}

export function takingMatchesTab(
  taking: {
    readyForReview: boolean;
    status: string;
    graded: boolean;
    dueDate?: string | null;
  },
  tab: AssignmentsTab,
  todayISO?: string,
): boolean {
  if (tab === "ready_for_review") return taking.readyForReview && !taking.graded;
  if (tab === "skipped") return taking.status === "Skipped";
  if (tab === "completed") {
    return taking.graded || (taking.status === "Done" && !taking.readyForReview);
  }
  if ((tab !== "future" && tab !== "late") || todayISO == null) return false;
  return studentTakingMatchesAllAssignmentsTab(
    {
      status: taking.status,
      graded: taking.graded,
      dueDate: taking.dueDate ?? null,
    },
    tab,
    todayISO,
  );
}

export function takingActionLabel(taking: {
  status: string;
  graded: boolean;
}): "Review" | "Grade" {
  if (taking.status === "Skipped" || !taking.graded) return "Review";
  return "Grade";
}

export function canSkipGradebookTaking(taking: {
  status: string;
  graded: boolean;
}): boolean {
  return !taking.graded && taking.status !== "Skipped";
}

export function gradebookLessonHref(taking: {
  courseId: string;
  lessonId: string | null;
}): string | null {
  if (!taking.lessonId) return null;
  return `/courses/${taking.courseId}/${taking.lessonId}`;
}

export function gradebookEditLessonHref(taking: {
  courseId: string;
  lessonId: string | null;
  status: string;
  graded: boolean;
}): string | null {
  if (!canSkipGradebookTaking(taking) || !taking.lessonId) return null;
  return `/courses/${taking.courseId}/${taking.lessonId}`;
}

export function takingMatchesGradebookTab(
  taking: { status: string; graded: boolean },
  tab: GradebookTab,
): boolean {
  if (tab === "graded") return taking.graded;
  if (tab === "skipped") return taking.status === "Skipped";
  return !taking.graded && taking.status !== "Skipped";
}

export type LessonAssignmentActionInput = {
  flow: string;
  takingId: string | null;
  status: string | null;
  graded: boolean | null;
};

export function lessonAssignmentAction(
  input: LessonAssignmentActionInput,
): { href: string; label: "Review" | "Grade" } | undefined {
  if (!input.takingId || !isGradeableFlow(input.flow)) return undefined;
  if (input.status == null || input.graded == null) return undefined;
  return {
    href: `/assessment/review/${input.takingId}`,
    label: takingActionLabel({
      status: input.status,
      graded: input.graded,
    }),
  };
}

/** Online Assessment only — matches Grade Assessment Grant Retake gate. */
export function canGrantRetake(flow: string): boolean {
  return flow === "OnlineAssessment";
}

export function studentLessonAssignmentAction(input: {
  flow: string;
  takingId: string | null;
  status: string | null;
}): { href: string; label: "Start Task" } | undefined {
  if (!input.takingId || input.flow !== "OnlineAssessment") return undefined;
  if (input.status !== "Incomplete") return undefined;
  return {
    href: `/assessment/take/${input.takingId}`,
    label: "Start Task",
  };
}

export function emptyAssignmentsTabMessage(): string {
  return "No Assignments Found";
}

export function canSkipAssignmentRow(taking: {
  status: string;
  graded: boolean;
  tab: AssignmentsTab;
}): boolean {
  if (taking.tab === "completed") return false;
  return canSkipGradebookTaking(taking);
}

export function canUnskipAssignmentRow(taking: {
  status: string;
  tab: AssignmentsTab;
}): boolean {
  return taking.tab === "skipped" && taking.status === "Skipped";
}

export function assignmentEditLessonHref(taking: {
  courseId: string;
  lessonId: string | null;
  status: string;
  graded: boolean;
  tab: AssignmentsTab;
}): string | null {
  if (!taking.lessonId) return null;
  if (canUnskipAssignmentRow(taking)) {
    return `/courses/${taking.courseId}/${taking.lessonId}`;
  }
  if (!canSkipAssignmentRow(taking)) return null;
  return `/courses/${taking.courseId}/${taking.lessonId}`;
}

export function emptySkipGradebookLabel(): string {
  return "Gradebook";
}

export function emptySkipGradebookHref(courseId: string): string {
  return `/gradebook/${courseId}`;
}

export function parentAssignmentsChromeActions(): string[] {
  return ["Save", "Clear Done Items"];
}

export function studentTakingMatchesAllAssignmentsTab(
  taking: { status: string; graded: boolean; dueDate: string | null },
  tab: StudentAllAssignmentsTab,
  todayISO: string,
): boolean {
  const completed =
    taking.graded ||
    taking.status === "Done" ||
    taking.status === "Submitted";
  if (tab === "completed") return completed;
  if (completed || taking.status === "Skipped") return false;
  const isLate = taking.dueDate != null && taking.dueDate < todayISO;
  return tab === "late" ? isLate : !isLate;
}

export function splitDurationSeconds(totalSeconds: number | null): {
  minutes: string;
  seconds: string;
} {
  if (
    totalSeconds == null ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds < 0
  ) {
    return { minutes: "", seconds: "" };
  }
  const whole = Math.floor(totalSeconds);
  return {
    minutes: String(Math.floor(whole / 60)),
    seconds: String(whole % 60),
  };
}

export function combineDurationSeconds(
  minutesRaw: string,
  secondsRaw: string,
): { ok: true; value: number | null } | { ok: false; error: string } {
  const mTrim = minutesRaw.trim();
  const sTrim = secondsRaw.trim();
  if (mTrim === "" && sTrim === "") {
    return { ok: true, value: null };
  }

  const minutes = mTrim === "" ? 0 : Number(mTrim);
  const seconds = sTrim === "" ? 0 : Number(sTrim);

  if (
    !Number.isInteger(minutes) ||
    minutes < 0 ||
    minutes > 10000 ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > 59
  ) {
    return {
      ok: false,
      error: "Expected time must use whole minutes (0+) and seconds (0–59)",
    };
  }

  return { ok: true, value: minutes * 60 + seconds };
}

export function formatExpectedDuration(
  totalSeconds: number | null,
): string | null {
  if (
    totalSeconds == null ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds < 0
  ) {
    return null;
  }
  const whole = Math.floor(totalSeconds);
  const minutes = Math.floor(whole / 60);
  const seconds = whole % 60;
  if (minutes > 0 && seconds > 0) return `${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m`;
  return `${seconds}s`;
}

export function displayGradebookTitle(
  title: string,
  gradebookTitle: string | null | undefined,
): string {
  const trimmed = gradebookTitle?.trim();
  return trimmed ? trimmed : title;
}

export function isTakingCompleted(
  status: string | null | undefined,
  graded?: boolean | null,
): boolean {
  return Boolean(graded) || status === "Done" || status === "Submitted";
}
