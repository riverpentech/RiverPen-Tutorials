import { apiGet } from "@/lib/api-client";
import { ApiRow, mapApiRows } from "@/files/api-shapes";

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
    reviews: course.reviews ?? [],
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
  ).then((result) => ({
    ...result,
    items: mapApiRows(result.items ?? [], toCatalogCourse),
  }));
}

export function listCategories() {
  return apiGet<ApiRow[]>("catalog/categories").then((items) =>
    mapApiRows(items, (item) => ({ ...item, is_active: item.isActive })),
  );
}

export function getCourseBySlug(input: { slug: string } | string) {
  const slug = typeof input === "string" ? input : input.slug;
  return apiGet<ApiRow>(`catalog/courses/${encodeURIComponent(slug)}`).then(toCourseDetailView);
}

export function getInstructorProfile(input: { instructorId: string }) {
  return apiGet(`catalog/instructors/${encodeURIComponent(input.instructorId)}`);
}

export function listInstructors() {
  return apiGet("catalog/instructors");
}
