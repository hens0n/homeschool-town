import { QUICK_FEEDBACK_CHIPS, quickScorePresets } from "@/domain/grading";

type AnswerQuestion = {
  id: string;
  prompt: string;
  correctAnswer: string;
  studentAnswer: string | null;
  isCorrect: boolean | null;
  pointsPossible: number;
  pointsEarned: number;
  comment: string;
};

type AnswersListProps = {
  questions: AnswerQuestion[];
  commentsByQuestion: Record<string, string>;
  pointsByQuestion: Record<string, number>;
  onCommentChange: (questionId: string, value: string) => void;
  onPointsChange: (questionId: string, value: number) => void;
};

function correctnessLabel(isCorrect: boolean | null): string {
  if (isCorrect === true) return "CORRECT";
  if (isCorrect === false) return "INCORRECT";
  return "—";
}

export function AnswersList({
  questions,
  commentsByQuestion,
  pointsByQuestion,
  onCommentChange,
  onPointsChange,
}: AnswersListProps) {
  return (
    <ul className="mt-5 space-y-4">
      {questions.map((question, index) => {
        const currentPoints =
          pointsByQuestion[question.id] ?? question.pointsEarned;
        const currentComment =
          commentsByQuestion[question.id] ?? question.comment;
        const presets = quickScorePresets(question.pointsPossible);

        return (
          <li
            key={question.id}
            id={`question-${index + 1}`}
            className="ui-card scroll-mt-20 p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold text-foreground">
                <span className="mr-1.5 text-muted">Q{index + 1}.</span>
                {question.prompt}
              </h3>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-1 print:hidden">
                  {presets.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onPointsChange(question.id, preset.value)}
                      className={
                        currentPoints === preset.value
                          ? "rounded-md border border-accent bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent"
                          : "rounded-md border border-border-strong bg-surface px-2 py-0.5 text-[11px] font-medium text-muted hover:bg-surface-muted hover:text-foreground"
                      }
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center gap-1.5 text-xs text-muted">
                  <span className="uppercase tracking-wide">Pts</span>
                  <input
                    type="number"
                    min={0}
                    max={question.pointsPossible}
                    step={0.5}
                    aria-label={`Points for ${question.prompt}`}
                    value={currentPoints}
                    onChange={(event) => {
                      const parsed = Number.parseFloat(event.target.value);
                      onPointsChange(
                        question.id,
                        Number.isFinite(parsed) ? parsed : 0,
                      );
                    }}
                    className="ui-input w-16 py-0.5 text-center text-sm tabular-nums"
                  />
                  <span className="text-muted">
                    / {question.pointsPossible}
                  </span>
                </label>
                <span
                  className={
                    question.isCorrect
                      ? "rounded-full bg-success-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-success"
                      : "rounded-full bg-danger-soft px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-danger"
                  }
                >
                  {correctnessLabel(question.isCorrect)}
                </span>
              </div>
            </div>
            <dl className="mt-4 grid gap-3 rounded-lg border border-border bg-surface-muted/40 p-3.5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                  Student&apos;s Answer
                </dt>
                <dd className="mt-1 font-medium text-foreground">
                  {question.studentAnswer ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                  Correct Answer
                </dt>
                <dd className="mt-1 font-medium text-foreground">
                  {question.correctAnswer}
                </dd>
              </div>
            </dl>
            <div className="mt-3.5 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 print:hidden">
                <span className="text-[11px] font-medium text-muted">
                  Quick comment:
                </span>
                {QUICK_FEEDBACK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      const trimmed = currentComment.trim();
                      const next = trimmed ? `${trimmed} ${chip}` : chip;
                      onCommentChange(question.id, next);
                    }}
                    className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
              <label className="block text-sm">
                <span className="sr-only">Comment for {question.prompt}</span>
                <textarea
                  rows={2}
                  value={currentComment}
                  onChange={(event) =>
                    onCommentChange(question.id, event.target.value)
                  }
                  placeholder="Leave a comment for the student to review"
                  className="ui-input"
                />
              </label>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
