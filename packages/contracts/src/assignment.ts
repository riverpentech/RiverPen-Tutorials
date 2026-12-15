import { z } from "zod";

export const SubmitAssignmentSchema = z.object({
  fileUri: z.string().max(2_000).optional(),
  fileName: z.string().max(255).optional(),
  note: z.string().max(10_000).optional(),
});

export const GradeAssignmentSchema = z.object({
  grade: z.number().min(0).max(100),
  feedback: z.string().max(5_000).optional(),
});

export type SubmitAssignment = z.infer<typeof SubmitAssignmentSchema>;
export type GradeAssignment = z.infer<typeof GradeAssignmentSchema>;
