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
    Object.fromEntries(assessment.questions.map((q) => [q.id, q.comment])),
  );

  const [pointsByQuestion, setPointsByQuestion] = useState<
    Record<string, number>
  >(() =>
    Object.fromEntries(assessment.questions.map((q) => [q.id, q.pointsEarned])),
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

  function handleSubmitGrade(redirectMode: "completed" | "next" = "completed") {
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
        redirectMode,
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
  const remainingCount = assessment.remainingReadyCount ?? 0;

  return (
    <div>
      <div className="ui-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                Grade Assessment
              </h1>
              {hasAnswers && livePercent != null && liveLetter ? (
                <span
                  data-testid="live-score-preview"
                  className="rounded-full bg-success-soft px-3 py-0.5 text-sm font-semibold tabular-nums text-success"
                >
                  {totalEarned} / {totalPossible} · {livePercent}% {liveLetter}
                </span>
              ) : null}
              {remainingCount > 0 ? (
                <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                  Queue: 1 of {remainingCount + 1} ready
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-muted">
              {assessment.title} · {assessment.studentName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="ui-btn-secondary"
            >
              Print
            </button>
            {hasAnswers ? (
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleSubmitGrade("completed")}
                className={
                  remainingCount > 0 ? "ui-btn-secondary" : "ui-btn-primary"
                }
              >
                {isPending ? "Submitting…" : "Submit Grade"}
              </button>
            ) : null}
            {hasAnswers && remainingCount > 0 ? (
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleSubmitGrade("next")}
                className="ui-btn-primary"
              >
                {isPending
                  ? "Submitting…"
                  : `Submit & Grade Next (${remainingCount}) →`}
              </button>
            ) : null}
            {showGrantRetake ? (
              <button
                type="button"
                disabled={isRetakePending}
                onClick={handleGrantRetake}
                className="ui-btn-secondary"
              >
                {isRetakePending ? "Granting…" : "Grant Retake"}
              </button>
            ) : null}
            <Link href="/assignments" className="ui-btn-secondary">
              Cancel
            </Link>
          </div>
        </div>

        {hasAnswers && filterable.length > 0 ? (
          <nav
            aria-label="Jump to question"
            className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-border pt-3.5 print:hidden"
          >
            <span className="mr-1 text-xs font-medium text-muted">
              Questions:
            </span>
            {filterable.map((q, idx) => {
              const earned = pointsByQuestion[q.id] ?? q.pointsEarned;
              const full = q.pointsPossible > 0 && earned >= q.pointsPossible;
              const partial = earned > 0 && earned < q.pointsPossible;
              const pillClass = full
                ? "bg-success-soft text-success border-transparent"
                : partial
                  ? "bg-warning-soft text-warning border-warning/40"
                  : "bg-danger-soft text-danger border-transparent";
              return (
                <a
                  key={q.id}
                  href={`#question-${idx + 1}`}
                  title={`Question ${idx + 1}: ${earned}/${q.pointsPossible} pts`}
                  className={`inline-flex h-7 min-w-7 items-center justify-center rounded-md border px-2 text-xs font-semibold tabular-nums transition-opacity hover:opacity-80 ${pillClass}`}
                >
                  {idx + 1}
                </a>
              );
            })}
          </nav>
        ) : null}
      </div>

      {retakeMessage ? (
        <p className="mt-3 text-sm font-medium text-success" role="status">
          {retakeMessage}
        </p>
      ) : null}
      {submitError ? (
        <p className="mt-3 text-sm font-medium text-danger" role="alert">
          {submitError}
        </p>
      ) : null}

      <div id="printTarget" className="mt-6">
        {hasAnswers ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">
                Questions &amp; Answers
              </h2>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={incorrectOnly}
                  onChange={(event) => setIncorrectOnly(event.target.checked)}
                  className="size-4 rounded border-border-strong"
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
