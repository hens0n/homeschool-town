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
    <ul className="mt-6 space-y-6">
      {questions.map((question) => (
        <li
          key={question.id}
          className="rounded-lg border border-black/10 p-4 dark:border-white/10"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium">{question.prompt}</h3>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-black/70 dark:text-white/70">
                <span className="uppercase tracking-wide">Pts</span>
                <input
                  type="number"
                  min={0}
                  max={question.pointsPossible}
                  step={0.5}
                  aria-label={`Points for ${question.prompt}`}
                  value={pointsByQuestion[question.id] ?? question.pointsEarned}
                  onChange={(event) => {
                    const parsed = Number.parseFloat(event.target.value);
                    onPointsChange(
                      question.id,
                      Number.isFinite(parsed) ? parsed : 0,
                    );
                  }}
                  className="w-16 rounded-md border border-black/15 bg-background px-2 py-0.5 text-sm text-foreground dark:border-white/20"
                />
                <span className="text-black/50 dark:text-white/50">
                  / {question.pointsPossible}
                </span>
              </label>
              <span
                className={
                  question.isCorrect
                    ? "text-xs font-semibold uppercase tracking-wide text-green-700 dark:text-green-400"
                    : "text-xs font-semibold uppercase tracking-wide text-red-700 dark:text-red-400"
                }
              >
                {correctnessLabel(question.isCorrect)}
              </span>
            </div>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-black/50 dark:text-white/50">
                Student&apos;s Answer
              </dt>
              <dd className="mt-1 font-medium">{question.studentAnswer ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-black/50 dark:text-white/50">Correct Answer</dt>
              <dd className="mt-1 font-medium">{question.correctAnswer}</dd>
            </div>
          </dl>
          <label className="mt-4 block text-sm">
            <span className="sr-only">Comment for {question.prompt}</span>
            <textarea
              rows={3}
              value={commentsByQuestion[question.id] ?? question.comment}
              onChange={(event) =>
                onCommentChange(question.id, event.target.value)
              }
              placeholder="Leave a comment for the student to review"
              className="w-full rounded-md border border-black/15 bg-background px-3 py-2 text-foreground dark:border-white/20"
            />
          </label>
        </li>
      ))}
    </ul>
  );
}