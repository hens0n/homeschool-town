import Link from "next/link";
import {
  emptySkipGradebookHref,
  emptySkipGradebookLabel,
} from "@/domain/assignments";

type EmptySkipStateProps = {
  courseId: string;
  lessonId?: string | null;
  assignmentId?: string;
  isOnlineAssessment?: boolean;
  hasQuestions?: boolean;
};

export function EmptySkipState({
  courseId,
  lessonId,
  assignmentId,
  isOnlineAssessment = false,
  hasQuestions = true,
}: EmptySkipStateProps) {
  if (isOnlineAssessment && !hasQuestions && lessonId && assignmentId) {
    return (
      <div className="ui-card border-warning/35 bg-warning-soft/50 px-6 py-10 text-center">
        <p className="text-sm font-semibold text-foreground">
          No questions have been added to this assessment yet.
        </p>
        <p className="mt-2 text-sm text-muted">
          Add prompts, answer keys, and point values so students can take this
          assessment online.
        </p>
        <div className="mt-4">
          <Link
            href={`/courses/${courseId}/${lessonId}/assessment/${assignmentId}`}
            className="ui-btn-primary"
          >
            Add Questions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="ui-card bg-surface-muted/40 px-6 py-10 text-center">
      <p className="text-sm font-semibold text-foreground">
        No answers were submitted for this assessment.
      </p>
      <p className="mt-2 text-sm text-muted">
        You may still set a grade in the{" "}
        <Link
          href={emptySkipGradebookHref(courseId)}
          className="font-medium text-accent hover:underline"
        >
          {emptySkipGradebookLabel()}
        </Link>
        .
      </p>
    </div>
  );
}
