import { describe, expect, it } from "vitest";
import { isStudentAnswerCorrect } from "@/domain/grading";

describe("student answer correctness", () => {
  it("marks exact match correct", () => {
    expect(isStudentAnswerCorrect("available-1", "available-1")).toBe(true);
  });

  it("trims both submitted input and answer key before compare", () => {
    expect(isStudentAnswerCorrect("  available-1  ", " available-1 ")).toBe(
      true,
    );
  });

  it("matches case-insensitively", () => {
    expect(isStudentAnswerCorrect("Pythagoras", "pythagoras")).toBe(true);
  });

  it("marks mismatch incorrect", () => {
    expect(isStudentAnswerCorrect("wrong", "available-1")).toBe(false);
  });
});
