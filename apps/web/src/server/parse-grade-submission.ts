import { z } from "zod";
import {
  MAX_GRADE_COMMENT_LENGTH,
  MAX_GRADE_POINTS,
} from "@/domain/grading";

const gradeLineSchema = z.object({
  questionId: z.uuid(),
  pointsEarned: z.number().finite().min(0).max(MAX_GRADE_POINTS),
  isCorrect: z.boolean(),
  comment: z.string().max(MAX_GRADE_COMMENT_LENGTH),
});

const gradeSubmissionSchema = z.object({
  takingId: z.uuid(),
  lines: z.array(gradeLineSchema).max(500),
  redirectMode: z.enum(["completed", "next"]).optional(),
});

export type ParsedGradeSubmission = z.infer<typeof gradeSubmissionSchema>;

export function parseGradeSubmission(input: unknown): ParsedGradeSubmission {
  return gradeSubmissionSchema.parse(input);
}
