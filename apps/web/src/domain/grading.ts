export const MAX_GRADE_POINTS = 10_000;
export const MAX_GRADE_COMMENT_LENGTH = 2_000;

export function clampPointsEarned(
  pointsEarned: number,
  pointsPossible: number,
): number {
  if (!Number.isFinite(pointsEarned) || !Number.isFinite(pointsPossible)) {
    return 0;
  }
  const max = Math.max(0, pointsPossible);
  return Math.min(max, Math.max(0, pointsEarned));
}

export function isStudentAnswerCorrect(
  submitted: string,
  correctAnswer: string,
): boolean {
  return (
    submitted.trim().toLowerCase() === correctAnswer.trim().toLowerCase()
  );
}

export type GradeDraftQuestion = {
  questionId: string;
  isCorrect: boolean;
  pointsEarned: number;
  pointsPossible: number;
  comment?: string;
};

export function filterIncorrectOnly<T extends { isCorrect: boolean }>(
  questions: T[],
  enabled: boolean,
): T[] {
  return enabled ? questions.filter((q) => !q.isCorrect) : questions;
}

export function sumPoints(
  questions: Array<{ pointsEarned: number; pointsPossible: number }>,
): { earned: number; possible: number } {
  return questions.reduce(
    (acc, q) => ({
      earned: acc.earned + q.pointsEarned,
      possible: acc.possible + q.pointsPossible,
    }),
    { earned: 0, possible: 0 },
  );
}

export function distributePointsAcrossQuestions(
  questions: Array<{ id: string; pointsPossible: number }>,
  totalEarned: number,
): Array<{ questionId: string; pointsEarned: number; isCorrect: boolean }> {
  let remaining = Math.max(0, totalEarned);
  return questions.map((q) => {
    const earned = Math.min(q.pointsPossible, remaining);
    remaining = Math.max(0, remaining - earned);
    return {
      questionId: q.id,
      pointsEarned: earned,
      isCorrect: q.pointsPossible > 0 && earned >= q.pointsPossible,
    };
  });
}

export const QUICK_FEEDBACK_CHIPS = [
  "Great work!",
  "Show your steps",
  "Check units",
  "Nice explanation",
  "Review lesson notes",
] as const;

export function quickScorePresets(
  pointsPossible: number,
): Array<{ label: string; value: number }> {
  const max = Math.max(0, pointsPossible);
  if (max === 0) return [{ label: "0", value: 0 }];
  const half = Math.round((max / 2) * 2) / 2;
  const presets: Array<{ label: string; value: number }> = [
    { label: "0", value: 0 },
  ];
  if (half > 0 && half < max) {
    presets.push({ label: `${half}`, value: half });
  }
  presets.push({ label: `${max} Full`, value: max });
  return presets;
}
