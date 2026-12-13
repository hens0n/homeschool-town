type SummaryQuestion = {
  id: string;
  prompt: string;
  pointsPossible: number;
  pointsEarned: number;
};

type SummaryPointsProps = {
  questions: SummaryQuestion[];
  pointsByQuestion: Record<string, number>;
  onPointsChange: (questionId: string, value: number) => void;
};

export function SummaryPoints({
  questions,
  pointsByQuestion,
  onPointsChange,
}: SummaryPointsProps) {
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold tracking-tight">Summary</h2>
      <ul className="mt-4 divide-y divide-black/10 rounded-lg border border-black/10 dark:divide-white/10 dark:border-white/10">
        {questions.map((question) => (
          <li
            key={question.id}
            className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-sm"
          >
            <span className="font-medium">{question.prompt}</span>
            <label className="flex items-center gap-2 text-black/70 dark:text-white/70">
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
                className="w-20 rounded-md border border-black/15 bg-background px-2 py-1 text-foreground dark:border-white/20"
              />
              <span className="text-black/50 dark:text-white/50">
                / {question.pointsPossible}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}