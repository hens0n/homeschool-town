import { describe, expect, it } from "vitest";
import { distributePointsAcrossQuestions } from "@/domain/grading";
import {
  formatGradeWeightsSummary,
  validateGradeSettings,
} from "@/domain/gradebook";

describe("distributePointsAcrossQuestions", () => {
  it("distributes total points sequentially across questions and clamps to possible", () => {
    const questions = [
      { id: "q1", pointsPossible: 2 },
      { id: "q2", pointsPossible: 2 },
      { id: "q3", pointsPossible: 2 },
    ];
    expect(distributePointsAcrossQuestions(questions, 5)).toEqual([
      { questionId: "q1", pointsEarned: 2, isCorrect: true },
      { questionId: "q2", pointsEarned: 2, isCorrect: true },
      { questionId: "q3", pointsEarned: 1, isCorrect: false },
    ]);
    expect(distributePointsAcrossQuestions(questions, 0)).toEqual([
      { questionId: "q1", pointsEarned: 0, isCorrect: false },
      { questionId: "q2", pointsEarned: 0, isCorrect: false },
      { questionId: "q3", pointsEarned: 0, isCorrect: false },
    ]);
  });
});

describe("validateGradeSettings", () => {
  it("validates credits and weights summing to 100%", () => {
    expect(
      validateGradeSettings({
        credits: 1,
        gradeScale: "10-point",
        gradeDisplay: "cumulative",
        useGradeWeights: true,
        weightCategories: [
          { name: "Test", weight: 70 },
          { name: "Quiz", weight: 30 },
        ],
      }),
    ).toEqual({ ok: true });

    expect(
      validateGradeSettings({
        credits: 0,
        gradeScale: "10-point",
        gradeDisplay: "cumulative",
        useGradeWeights: true,
        weightCategories: [
          { name: "Test", weight: 60 },
          { name: "Quiz", weight: 40 },
        ],
      }),
    ).toEqual({ ok: false, error: "Credits must be greater than 0" });

    expect(
      validateGradeSettings({
        credits: 1,
        gradeScale: "10-point",
        gradeDisplay: "cumulative",
        useGradeWeights: true,
        weightCategories: [
          { name: "Test", weight: 70 },
          { name: "Quiz", weight: 40 },
        ],
      }),
    ).toEqual({ ok: false, error: "Weights must total 100%" });

    expect(
      formatGradeWeightsSummary({
        useGradeWeights: true,
        weightCategories: [
          { name: "Test", weight: 70 },
          { name: "Quiz", weight: 30 },
          { name: "Other", weight: 0 },
        ],
      }),
    ).toBe("Test 70% · Quiz 30%");
  });
});
