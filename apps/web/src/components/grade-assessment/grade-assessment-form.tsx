"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { filterIncorrectOnly } from "@/domain/grading";
import { letterForPercent } from "@/domain/gradebook";
import type { GradeAssessmentDto } from "@/server/assessment-taking";
import { grantRetakeAction } from "@/server/grant-retake-action";
import { submitGradeAction } from "@/server/submit-grade-action";
import { AnswersList } from "./answers-list";
import { EmptySkipState } from "./empty-skip-state";
import { SummaryPoints } from "./summary-points";

type GradeAssessmentFormProps = {
  assessment: GradeAssessmentDto;
};

type QuestionForFilter = GradeAssessmentDto["questions"][number] & {
  isCorrect: boolean;
};

function toFilterable(
  questions: GradeAssessmentDto["questions"],
): QuestionForFilter[] {
  return questions
    .filter((q) => q.studentAnswer !== null && q.isCorrect !== null)
    .map((q) => ({
      ...q,
      isCorrect: q.isCorrect as boolean,
    }));
}

export function GradeAssessmentForm({ assessment }: GradeAssessmentFormProps) {
  const hasAnswers = assessment.questions.some(
    (question) => question.studentAnswer !== null,
  );
  const [incorrectOnly, setIncorrectOnly] = useState(false);

  const filterable = useMemo(
    () => toFilterable(assessment.questions),
    [assessment.questions],
  );

  const incorrectCount = filterable.filter((q) => !q.isCorrect).length;

  const visibleQuestions = useMemo(() => {
    if (!hasAnswers) return [];
    return filterIncorrectOnly(filterable, incorrectOnly);
  }, [filterable, hasAnswers, incorrectOnly]);

  const [commentsByQuestion, setCommentsByQuestion] = useState<
    Record<string, string>
  >(() =>
    Object.fromEntries(
      assessment.questions.map((q) => [q.id, q.comment]),
    ),
  );

  const [pointsByQuestion, setPointsByQuestion] = useState<
    Record<string, number>
  >(() =>
    Object.fromEntries(
      assessment.questions.map((q) => [q.id, q.pointsEarned]),
    ),
  );

  const [isCorrectByQuestion] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      assessment.questions
        .filter((q) => q.isCorrect !== null)
        .map((q) => [q.id, q.isCorrect as boolean]),
    ),
  );

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [retakeMessage, setRetakeMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isRetakePending, startRetakeTransition] = useTransition();

  function handleGrantRetake() {
    const confirmed = window.confirm(
      "Grant a retake? The student will get a new attempt without seeing prior answers.",
    );
    if (!confirmed) return;

    setSubmitError(null);
    setRetakeMessage(null);
    startRetakeTransition(() => {
      void grantRetakeAction(assessment.takingId).then((result) => {
        if (!result.ok) {
          setSubmitError(result.error);
          return;
        }
        setRetakeMessage(
          "Retake granted. The student has a new Incomplete attempt.",
        );
      });
    });
  }

  function handleSubmitGrade() {
    setSubmitError(null);
    const lines = filterable.map((question) => ({
      questionId: question.id,
      pointsEarned: pointsByQuestion[question.id] ?? question.pointsEarned,
      isCorrect: isCorrectByQuestion[question.id] ?? question.isCorrect,
      comment: commentsByQuestion[question.id] ?? "",
    }));

    startTransition(() => {
      void submitGradeAction({
        takingId: assessment.takingId,
        lines,
      }).catch((error: unknown) => {
        const digest =
          typeof error === "object" &&
          error !== null &&
          "digest" in error &&
          typeof error.digest === "string"
            ? error.digest
            : "";
        if (digest.startsWith("NEXT_REDIRECT")) {
          throw error;
        }
        setSubmitError("Could not submit grade. Please try again.");
      });
    });
  }

  const totalPossible = filterable.reduce((sum, q) => sum + q.pointsPossible, 0);
  const totalEarned = filterable.reduce(
    (sum, q) => sum + (pointsByQuestion[q.id] ?? q.pointsEarned),
    0,
  );
  const livePercent =
    totalPossible > 0 ? Math.round((100 * totalEarned) / totalPossible) : null;
  const liveLetter =
    livePercent != null
      ? letterForPercent(livePercent, assessment.gradeScale)
      : null;
  const hasQuestions = assessment.questions.length > 0;
  const showGrantRetake = assessment.canGrantRetake && hasQuestions && hasAnswers;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            Grade Assessment
          </h1>
          {hasAnswers && livePercent != null && liveLetter ? (
            <span
              data-testid="live-score-preview"
              className="rounded-full bg-black/5 px-3 py-0.5 text-sm font-medium dark:bg-white/10"
            >
              {totalEarned} / {totalPossible} · {livePercent}% {liveLetter}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md border border-black/15 px-4 py-2 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Print
          </button>
          {hasAnswers ? (
            <button
              type="button"
              disabled={isPending}
              onClick={handleSubmitGrade}
              className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
            >
              {isPending ? "Submitting…" : "Submit Grade"}
            </button>
          ) : null}
          {showGrantRetake ? (
            <button
              type="button"
              disabled={isRetakePending}
              onClick={handleGrantRetake}
              className="rounded-md border border-black/15 px-4 py-2 text-sm font-medium hover:bg-black/5 disabled:opacity-60 dark:border-white/20 dark:hover:bg-white/10"
            >
              {isRetakePending ? "Granting…" : "Grant Retake"}
            </button>
          ) : null}
          <Link
            href="/assignments"
            className="rounded-md border border-black/15 px-4 py-2 text-sm font-medium hover:bg-black/5 dark:border-white/20 dark:hover:bg-white/10"
          >
            Cancel
          </Link>
        </div>
      </div>

      <p className="mt-2 text-sm text-black/60 dark:text-white/60">
        {assessment.title} · {assessment.studentName}
      </p>
      {retakeMessage ? (
        <p className="mt-2 text-sm text-green-700 dark:text-green-400" role="status">
          {retakeMessage}
        </p>
      ) : null}
      {submitError ? (
        <p className="mt-2 text-sm text-red-700 dark:text-red-400" role="alert">
          {submitError}
        </p>
      ) : null}

      <div id="printTarget" className="mt-8">
        {hasAnswers ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold tracking-tight">
                Questions &amp; Answers
              </h2>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={incorrectOnly}
                  onChange={(event) => setIncorrectOnly(event.target.checked)}
                  className="size-4 rounded border-black/20 dark:border-white/30"
                />
                Incorrect Answers Only ({incorrectCount})
              </label>
            </div>
            <AnswersList
              questions={visibleQuestions}
              commentsByQuestion={commentsByQuestion}
              pointsByQuestion={pointsByQuestion}
              onCommentChange={(questionId, value) =>
                setCommentsByQuestion((prev) => ({
                  ...prev,
                  [questionId]: value,
                }))
              }
              onPointsChange={(questionId, value) =>
                setPointsByQuestion((prev) => ({
                  ...prev,
                  [questionId]: value,
                }))
              }
            />
            <SummaryPoints
              questions={hasAnswers ? filterable : []}
              pointsByQuestion={pointsByQuestion}
              gradeScale={assessment.gradeScale}
              onPointsChange={(questionId, value) =>
                setPointsByQuestion((prev) => ({
                  ...prev,
                  [questionId]: value,
                }))
              }
            />
          </>
        ) : (
          <EmptySkipState
            courseId={assessment.courseId}
            lessonId={assessment.lessonId}
            assignmentId={assessment.assignmentId}
            isOnlineAssessment={assessment.flow === "OnlineAssessment"}
            hasQuestions={hasQuestions}
          />
        )}
      </div>
    </div>
  );
}