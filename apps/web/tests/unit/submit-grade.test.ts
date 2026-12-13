import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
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
});