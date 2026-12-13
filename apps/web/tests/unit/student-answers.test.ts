import { describe, expect, it } from "vitest";

/** Mirrors submitStudentAssessment correctness check. */
function isAnswerCorrect(value: string, correctAnswer: string): boolean {
  return value.trim() === correctAnswer;
}

describe("student answer correctness", () => {
  it("marks exact match correct", () => {
    expect(isAnswerCorrect("available-1", "available-1")).toBe(true);
  });

  it("trims student input before compare", () => {
    expect(isAnswerCorrect("  available-1  ", "available-1")).toBe(true);
  });

  it("marks mismatch incorrect", () => {
    expect(isAnswerCorrect("wrong", "available-1")).toBe(false);
  });
});
