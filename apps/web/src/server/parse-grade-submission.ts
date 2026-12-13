import { z } from "zod";

const gradeLineSchema = z.object({
  questionId: z.uuid(),
  pointsEarned: z.number(),
  isCorrect: z.boolean(),
  comment: z.string(),
});

const gradeSubmissionSchema = z.object({
  takingId: z.uuid(),
  lines: z.array(gradeLineSchema),
});

export type ParsedGradeSubmission = z.infer<typeof gradeSubmissionSchema>;

export function parseGradeSubmission(input: unknown): ParsedGradeSubmission {
  return gradeSubmissionSchema.parse(input);
}