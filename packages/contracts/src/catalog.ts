import { z } from "zod";

export const CatalogCourseSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  slug: z.string(),
  shortDescription: z.string().nullable().optional(),
  thumbnailUrl: z.string().nullable().optional(),
  categoryName: z.string().nullable().optional(),
  instructorId: z.string().nullable().optional(),
  instructorName: z.string().optional(),
  price: z.number().nonnegative(),
  currency: z.string().length(3),
  rating: z.number().min(0).max(5).optional(),
  enrolmentCount: z.number().int().nonnegative().optional(),
});

export const CatalogPageSchema = z.object({
  items: z.array(CatalogCourseSchema),
  total: z.number().int().nonnegative(),
});

export const InstructorProfileSchema = z.object({
  id: z.string().min(1),
  fullName: z.string(),
  headline: z.string().nullable().optional(),
  bio: z.string().nullable().optional(),
  expertise: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
});

export type CatalogCourse = z.infer<typeof CatalogCourseSchema>;
export type CatalogPage = z.infer<typeof CatalogPageSchema>;
export type InstructorProfile = z.infer<typeof InstructorProfileSchema>;
