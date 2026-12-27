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
      <div className="rounded-lg border border-amber-300/70 bg-amber-50/70 px-6 py-10 text-center dark:border-amber-700/60 dark:bg-amber-950/30">
        <p className="text-sm font-medium">
          No questions have been added to this assessment yet.
        </p>
        <p className="mt-2 text-sm text-black/65 dark:text-white/65">
          Add prompts, answer keys, and point values so students can take this
          assessment online.
        </p>
        <div className="mt-4">
          <Link
            href={`/courses/${courseId}/${lessonId}/assessment/${assignmentId}`}
            className="inline-flex rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background"
          >
            Add Questions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-black/10 bg-black/[0.02] px-6 py-10 text-center dark:border-white/10 dark:bg-white/[0.04]">
      <p className="text-sm font-medium">
        No answers were submitted for this assessment.
      </p>
      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        You may still set a grade in the{" "}
        <Link
          href={emptySkipGradebookHref(courseId)}
          className="font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          {emptySkipGradebookLabel()}
        </Link>
        .
      </p>
    </div>
  );
}
