import { describe, expect, it } from "vitest";
import {
  filterIncorrectOnly,
  sumPoints,
  type GradeDraftQuestion,
} from "@/domain/grading";

const sample: GradeDraftQuestion[] = [
  { questionId: "q1", isCorrect: true, pointsEarned: 1, pointsPossible: 1 },
  { questionId: "q2", isCorrect: false, pointsEarned: 0, pointsPossible: 1 },
  { questionId: "q3", isCorrect: false, pointsEarned: 0.5, pointsPossible: 1 },
];

describe("filterIncorrectOnly", () => {
  it("returns only incorrect questions when enabled", () => {
    expect(filterIncorrectOnly(sample, true).map((q) => q.questionId)).toEqual([
      "q2",
      "q3",
    ]);
  });

  it("returns all when disabled", () => {
    expect(filterIncorrectOnly(sample, false)).toHaveLength(3);
  });
});

describe("sumPoints", () => {
  it("sums earned and possible", () => {
    expect(sumPoints(sample)).toEqual({ earned: 1.5, possible: 3 });
  });
});