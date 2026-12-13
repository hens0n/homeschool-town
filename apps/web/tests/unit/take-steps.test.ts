import { describe, expect, it } from "vitest";
import {
  nextTakeStep,
  previousTakeStep,
  takePrimaryAction,
  takeQuestionLabel,
} from "@/domain/take-steps";

describe("take question steps", () => {
  it("labels the current question", () => {
    expect(takeQuestionLabel(0, 3)).toBe("Question 1 of 3");
    expect(takeQuestionLabel(2, 3)).toBe("Question 3 of 3");
  });

  it("advances to the next question and then Review", () => {
    expect(nextTakeStep({ kind: "question", index: 0 }, 3)).toEqual({
      kind: "question",
      index: 1,
    });
    expect(nextTakeStep({ kind: "question", index: 2 }, 3)).toEqual({
      kind: "review",
    });
    expect(takePrimaryAction({ kind: "question", index: 0 }, 3)).toBe(
      "Next Question",
    );
    expect(takePrimaryAction({ kind: "question", index: 2 }, 3)).toBe("Review");
    expect(takePrimaryAction({ kind: "review" }, 3)).toBe("Submit Assessment");
  });

  it("goes back one question and from Review to the last question", () => {
    expect(previousTakeStep({ kind: "question", index: 0 }, 3)).toEqual({
      kind: "question",
      index: 0,
    });
    expect(previousTakeStep({ kind: "question", index: 1 }, 3)).toEqual({
      kind: "question",
      index: 0,
    });
    expect(previousTakeStep({ kind: "review" }, 3)).toEqual({
      kind: "question",
      index: 2,
    });
  });
});
