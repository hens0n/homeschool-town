import { letterForPercent } from "@/domain/gradebook";

type SummaryQuestion = {
  id: string;
  prompt: string;
  pointsPossible: number;
  pointsEarned: number;
};

type SummaryPointsProps = {
  questions: SummaryQuestion[];
  pointsByQuestion: Record<string, number>;
  gradeScale?: string;
  onPointsChange: (questionId: string, value: number) => void;
};

export function SummaryPoints({
  questions,
  pointsByQuestion,
  gradeScale = "10-point",
  onPointsChange,
}: SummaryPointsProps) {
  const totalPossible = questions.reduce((sum, q) => sum + q.pointsPossible, 0);
  const totalEarned = questions.reduce(
    (sum, q) => sum + (pointsByQuestion[q.id] ?? q.pointsEarned),
    0,
  );
  const percent =
    totalPossible > 0 ? Math.round((100 * totalEarned) / totalPossible) : null;
  const letter =
    percent != null ? letterForPercent(percent, gradeScale) : null;

  return (
    <section className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Summary
        </h2>
        {percent != null && letter ? (
          <p className="text-sm font-semibold tabular-nums text-foreground">
            Total: {totalEarned} / {totalPossible} ({percent}% {letter})
          </p>
        ) : null}
      </div>
      <ul className="ui-card mt-3 divide-y divide-border overflow-hidden">
        {questions.map((question) => (
          <li
            key={question.id}
            className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-sm"
          >
            <span className="font-medium text-foreground">
              {question.prompt}
            </span>
            <label className="flex items-center gap-2 text-muted">
              <span className="text-xs uppercase tracking-wide">Points</span>
              <input
                type="number"
                min={0}
                max={question.pointsPossible}
                step={0.5}
                value={pointsByQuestion[question.id] ?? question.pointsEarned}
                onChange={(event) => {
                  const parsed = Number.parseFloat(event.target.value);
                  onPointsChange(
                    question.id,
                    Number.isFinite(parsed) ? parsed : 0,
                  );
                }}
                className="ui-input w-20 py-1 text-center tabular-nums"
              />
              <span className="tabular-nums text-muted">
                / {question.pointsPossible}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
