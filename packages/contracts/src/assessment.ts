import { z } from "zod";

export const AssessmentAnswerSchema = z.object({
  questionId: z.string().min(1).max(80),
  answer: z.union([z.string(), z.boolean(), z.array(z.string())]),
});

export const SubmitAssessmentAttemptSchema = z.object({
  answers: z.array(AssessmentAnswerSchema).max(300),
});

export type SubmitAssessmentAttempt = z.infer<typeof SubmitAssessmentAttemptSchema>;
