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