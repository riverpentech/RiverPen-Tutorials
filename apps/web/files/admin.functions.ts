import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

export function getAdminOverview() { return apiGet("admin/overview"); }
export function toAppUser(user: ApiRow): ApiRow {
  return {
    ...user,
    full_name: user.fullName,
    created_date: user.createdAt,
    account_status: String(user.accountStatus).toLowerCase(),
    role: String(user.role ?? "").toLowerCase(),
    is_instructor: user.role === "INSTRUCTOR",
  };
}
export function listAppUsers(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | undefined>;
  return apiGet<ApiRow[]>("admin/users", data).then((users) => mapApiRows(users, toAppUser));
}
export type UserSuggestion = {
  id: string;
  fullName: string;
  email: string;
  role: string;
  accountStatus: string;
};

export function listUserSuggestions(
  q: string,
  options: { signal?: AbortSignal } = {},
): Promise<UserSuggestion[]> {
  const trimmed = q.trim();
  if (trimmed.length < 2) return Promise.resolve([]);
  return apiGet<{ items?: ApiRow[] }>(
    "admin/users/suggestions",
    { q: trimmed.slice(0, 80) },
    options,
  ).then((result) =>
    (result.items ?? []).map((row) => ({
      id: String(row.id ?? ""),
      fullName: String(row.fullName ?? ""),
      email: String(row.email ?? ""),
      role: String(row.role ?? "").toLowerCase(),
      accountStatus: String(row.accountStatus ?? "").toLowerCase(),
    })),
  );
}

export function setUserRole(input: unknown) {
  const data = unwrap(input) as { userId: string; role: string };
  return apiPost(`admin/users/${encodeURIComponent(data.userId)}/role`, {
    role: data.role.toUpperCase(),
  });
}
export function setUserStatus(input: unknown) {
  const data = unwrap(input) as { userId: string; status: string };
  return apiPost(`admin/users/${encodeURIComponent(data.userId)}/status`, {
    status: data.status.toUpperCase(),
  });
}
export function toAdminCourse(course: ApiRow): ApiRow {
      const instructor = course.instructor as ApiRow | null | undefined;
      const category = course.category as ApiRow | null | undefined;
      return ({
      ...course,
      status: String(course.status).toLowerCase(),
      instructor_name: instructor?.fullName ?? "",
      category_name: category?.name ?? "",
      short_description: course.shortDescription ?? "",
      lesson_count: course.lessonCount ?? 0,
      updated_date: course.updatedAt,
    });
}
export function listCoursesForAdmin(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | number | undefined>;
  return apiGet<ApiRow[]>("admin/courses", data).then((items) => mapApiRows(items, toAdminCourse));
}
export function moderateCourse(input: unknown) {
  const data = unwrap(input) as { courseId: string; decision: string; note?: string };
  return apiPost(`admin/courses/${encodeURIComponent(data.courseId)}/moderate`, {
    decision: data.decision.toUpperCase(),
    note: data.note,
  });
}
export function listCategoriesForAdmin() { return apiGet("admin/categories"); }
export function saveCategory(input: unknown) {
  const data = unwrap(input) as Record<string, unknown>;
  return apiPost("admin/categories", {
    ...data,
    categoryId: data.categoryId ?? data.id,
    isActive: data.isActive ?? data.is_active,
  });
}
export function deleteCategory(input: unknown) {
  const data = unwrap(input) as { categoryId: string };
  return apiDelete(`admin/categories/${encodeURIComponent(data.categoryId)}`);
}
export function listEnrolments(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | number | undefined>;
  return apiGet("admin/enrolments", data);
}
export function setEnrolmentStatus(input: unknown) {
  const data = unwrap(input) as { enrolmentId: string };
  return apiPatch(`admin/enrolments/${encodeURIComponent(data.enrolmentId)}/status`, data);
}
export function toModerationQueueView(queue: ApiRow) {
  return {
    reports: mapApiRows((queue.reports ?? []) as ApiRow[], (report) => ({
      ...report,
      content_type: report.contentType,
      created_date: report.createdAt,
    })),
    reviews: mapApiRows((queue.flaggedReviews ?? []) as ApiRow[], (review) => ({
      ...review,
      learner_name: review.learnerName,
      course_title: review.courseTitle,
    })),
    posts: mapApiRows((queue.flaggedPosts ?? []) as ApiRow[], (post) => ({
      ...post,
      author_name: post.authorName,
    })),
  };
}
export function getModerationQueue() {
  return apiGet<ApiRow>("admin/moderation").then(toModerationQueueView);
}
export function moderateReview(input: unknown) {
  const data = unwrap(input) as { reviewId: string; status: string };
  return apiPost(`admin/reviews/${encodeURIComponent(data.reviewId)}/moderate`, {
    status: data.status.toUpperCase(),
  });
}
export function moderateDiscussion(input: unknown) {
  const data = unwrap(input) as { postId: string; status: string };
  return apiPost(`admin/discussions/${encodeURIComponent(data.postId)}/moderate`, {
    status: data.status.toUpperCase(),
  });
}
export function resolveReport(input: unknown) {
  const data = unwrap(input) as { reportId: string; status: string; note?: string };
  return apiPost(`admin/reports/${encodeURIComponent(data.reportId)}/resolve`, {
    status: data.status.toUpperCase(),
    note: data.note,
  });
}
export function getAuditLog(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | number | undefined>;
  return apiGet("admin/audit-logs", data);
}
export function getPlatformSettings() { return apiGet("admin/settings"); }
export function savePlatformSetting(input: unknown) {
  return apiPost("admin/settings", unwrap(input));
}
export function getAdminAnalytics() { return apiGet("admin/analytics"); }
