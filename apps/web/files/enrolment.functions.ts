import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

export function enrolInFreeCourse(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiPost(`learning/courses/${encodeURIComponent(data.courseId)}/enrol`);
}

export function getMyEnrolments() {
  return apiGet<ApiRow[]>("learning/enrolments").then((items) =>
    mapApiRows(items, (item) => {
      const course = item.course as ApiRow | null | undefined;
      return ({
      ...item,
      status: String(item.status).toLowerCase(),
      progress_percent: item.progressPercent,
      course_id: item.courseId,
      course: course
        ? {
            ...course,
            thumbnail_url: course.thumbnailUrl,
            short_description: course.shortDescription,
          }
        : null,
    });
    }),
  );
}

export function getCourseAccess(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiGet(`learning/courses/${encodeURIComponent(data.courseId)}/access`);
}

export function toAdminEnrolment(item: ApiRow): ApiRow {
      const course = item.course as ApiRow | null | undefined;
      const learner = item.learner as ApiRow | null | undefined;
      return ({
      ...item,
      status: String(item.status).toLowerCase(),
      course_title: course?.title ?? "",
      learner_name: learner?.fullName ?? "",
      learner_email: learner?.email ?? "",
      created_date: item.createdAt,
      enrolled_at: item.enrolledAt,
      progress_percent: item.progressPercent,
    });
}

export function listEnrolments(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | number | undefined>;
  return apiGet<ApiRow[]>("admin/enrolments", data).then((items) => mapApiRows(items, toAdminEnrolment));
}

export function setEnrolmentStatus(input: unknown) {
  const data = unwrap(input) as { enrolmentId: string; status: string };
  return apiPatch(`admin/enrolments/${encodeURIComponent(data.enrolmentId)}/status`, {
    status: data.status.toUpperCase(),
  });
}
