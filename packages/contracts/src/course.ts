import { z } from "zod";

export const CourseIdSchema = z.string().min(1).max(80);
export const CourseDifficultySchema = z.enum(["beginner", "intermediate", "advanced"]);

export const CourseDraftInputSchema = z.object({
  title: z.string().trim().min(6).max(140),
  difficulty: CourseDifficultySchema,
  shortDescription: z.string().max(300).optional(),
  description: z.string().max(10_000).optional(),
  categoryId: z.string().max(80).optional(),
  language: z.string().max(60).optional(),
  objectives: z.array(z.string().max(500)).max(30).optional(),
  prerequisites: z.array(z.string().max(500)).max(30).optional(),
  targetAudience: z.string().max(500).optional(),
  faqs: z
    .array(
      z.object({
        question: z.string().trim().min(3).max(300),
        answer: z.string().trim().min(1).max(5_000),
      }),
    )
    .max(30)
    .optional(),
  grantsCertificate: z.boolean().optional(),
  estimatedDuration: z.number().int().min(0).max(100_000).optional(),
  price: z.number().min(0).max(10_000_000).optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  thumbnailUrl: z.string().max(2_000).optional(),
});

export const FreePreviewLessonSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  type: z.string(),
  content: z.string().nullable().optional(),
  mediaUrl: z.string().nullable().optional(),
  externalUrl: z.string().nullable().optional(),
  durationMinutes: z.number().nullable().optional(),
  sectionTitle: z.string(),
});

export type CourseDraftInput = z.infer<typeof CourseDraftInputSchema>;
export type FreePreviewLesson = z.infer<typeof FreePreviewLessonSchema>;
