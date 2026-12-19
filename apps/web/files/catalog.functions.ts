import { apiGet } from "@/lib/api-client";
import { ApiRow, mapApiRows } from "@/files/api-shapes";
import { CatalogPageSchema } from "@riverpen/contracts";

export function toCatalogCourse(course: ApiRow): ApiRow {
  return {
    ...course,
    short_description: course.shortDescription ?? "",
    thumbnail_url: course.thumbnailUrl ?? "",
    category_name: course.categoryName ?? course.category?.name ?? "",
    instructor_id: course.instructorId ?? course.instructor?.id ?? "",
    instructor_name: course.instructorName ?? course.instructor?.fullName ?? "RiverPen Instructor",
    estimated_duration: course.estimatedDuration ?? 0,
    enrolment_count: course.enrolmentCount ?? 0,
    review_count: course.reviewCount ?? 0,
    target_audience: course.targetAudience ?? "",
    review_note: course.moderationNote ?? "",
    faqs: Array.isArray(course.faqs) ? course.faqs : [],
    grants_certificate: Boolean(course.grantsCertificate ?? course.grants_certificate),
  };
}

export function toCourseDetailView(course: ApiRow) {
  const mappedCourse = toCatalogCourse(course);
  return {
    course: mappedCourse,
    sections: mapApiRows(course.sections ?? [], (section) => ({
      ...section,
      lessons: mapApiRows(section.lessons ?? [], (lesson) => ({
        ...lesson,
        duration: lesson.durationMinutes ?? 0,
        isFreePreview: Boolean(lesson.isFreePreview),
      })),
    })),
    reviews: mapApiRows(course.reviews ?? [], (review) => ({
      ...review,
      learner_name: review.learnerName ?? review.learner_name ?? "Learner",
      created_date: review.createdAt ?? review.created_date,
    })),
  };
}

export function listCourses(
  input: Record<string, unknown> = {},
  options: { signal?: AbortSignal } = {},
) {
  const data = (input.data as Record<string, unknown> | undefined) ?? input;
  return apiGet<ApiRow>(
    "catalog/courses",
    data as Record<string, string | number | boolean | undefined>,
    options,
  ).then(normalizeCatalogCourses);
}

export function normalizeCatalogCourses(result: ApiRow): ApiRow {
  const parsed = CatalogPageSchema.safeParse(result);
  return {
    ...result,
    items: mapApiRows(parsed.success ? parsed.data.items : result.items ?? [], toCatalogCourse),
  };
}

export type CourseSuggestion = {
  id: string;
  slug: string;
  title: string;
  difficulty?: string;
  price?: number;
  currency?: string;
  category_name?: string;
  category_slug?: string;
  instructor_name?: string;
};

export function listCourseSuggestions(
  q: string,
  options: { signal?: AbortSignal } = {},
): Promise<CourseSuggestion[]> {
  const trimmed = q.trim();
  if (trimmed.length < 2) return Promise.resolve([]);
  return apiGet<{ items?: ApiRow[] }>(
    "catalog/courses/suggestions",
    { q: trimmed.slice(0, 80) },
    options,
  ).then((result) =>
    (result.items ?? []).map((row) => ({
      id: String(row.id ?? ""),
      slug: String(row.slug ?? ""),
      title: String(row.title ?? ""),
      difficulty: row.difficulty ? String(row.difficulty) : undefined,
      price: typeof row.price === "number" ? row.price : undefined,
      currency: row.currency ? String(row.currency) : undefined,
      category_name: row.categoryName ? String(row.categoryName) : undefined,
      category_slug: row.categorySlug ? String(row.categorySlug) : undefined,
      instructor_name: row.instructorName ? String(row.instructorName) : undefined,
    })),
  );
}

export function listCategories(): Promise<Array<ApiRow & { id: string; name: string }>> {
  return apiGet<Array<ApiRow & { id: string; name: string }>>("catalog/categories").then(normalizeCategories);
}

export function normalizeCategories(
  items: Array<ApiRow & { id: string; name: string }>,
): Array<ApiRow & { id: string; name: string; is_active?: boolean }> {
  return items.map((item) => ({ ...item, is_active: item.isActive }));
}
