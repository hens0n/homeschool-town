import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  MAX_GRADE_COMMENT_LENGTH,
  MAX_GRADE_POINTS,
  clampPointsEarned,
} from "@/domain/grading";
import { parseGradeSubmission } from "@/server/parse-grade-submission";

const validPayload = {
  takingId: "11111111-1111-4111-8111-111111111111",
  lines: [
    {
      questionId: "22222222-2222-4222-8222-222222222222",
      pointsEarned: 1,
      isCorrect: true,
      comment: "Nice work",
    },
  ],
};

describe("parseGradeSubmission", () => {
  it("accepts a valid payload", () => {
    expect(parseGradeSubmission(validPayload)).toEqual(validPayload);
  });

  it("rejects missing takingId", () => {
    expect(() =>
      parseGradeSubmission({ lines: validPayload.lines }),
    ).toThrow(ZodError);
  });

  it("rejects negative, non-finite, or excessive pointsEarned", () => {
    for (const bad of [-0.5, Number.NaN, Number.POSITIVE_INFINITY, MAX_GRADE_POINTS + 1]) {
      expect(() =>
        parseGradeSubmission({
          ...validPayload,
          lines: [{ ...validPayload.lines[0], pointsEarned: bad }],
        }),
      ).toThrow(ZodError);
    }
  });

  it("rejects comments exceeding MAX_GRADE_COMMENT_LENGTH", () => {
    expect(() =>
      parseGradeSubmission({
        ...validPayload,
        lines: [
          {
            ...validPayload.lines[0],
            comment: "x".repeat(MAX_GRADE_COMMENT_LENGTH + 1),
          },
        ],
      }),
    ).toThrow(ZodError);
  });
});

describe("clampPointsEarned", () => {
  it("clamps pointsEarned to [0, pointsPossible]", () => {
    expect(clampPointsEarned(-2, 5)).toBe(0);
    expect(clampPointsEarned(3.5, 5)).toBe(3.5);
    expect(clampPointsEarned(9, 5)).toBe(5);
    expect(clampPointsEarned(Number.NaN, 5)).toBe(0);
    expect(clampPointsEarned(2, -1)).toBe(0);
  });
});