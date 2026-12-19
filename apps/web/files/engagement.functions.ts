import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

export function listCourseReviews(input: unknown) {
  const data = unwrap(input) as { courseId: string; page?: number; limit?: number };
  return apiGet(`learning/courses/${encodeURIComponent(data.courseId)}/reviews`, {
    page: data.page ?? 1,
    limit: data.limit ?? 20,
  });
}
export function createCourseReview(input: unknown) {
  const data = unwrap(input) as { courseId: string } & Record<string, unknown>;
  const { courseId: _courseId, ...body } = data;
  return apiPost(`learning/courses/${encodeURIComponent(data.courseId)}/reviews`, body);
}
export function updateCourseReview(input: unknown) {
  const data = unwrap(input) as { reviewId: string } & Record<string, unknown>;
  const { reviewId, ...body } = data;
  return apiPatch(`engagement/reviews/${encodeURIComponent(reviewId)}`, body);
}
export function deleteCourseReview(input: unknown) {
  const data = unwrap(input) as { reviewId: string };
  return apiDelete(`engagement/reviews/${encodeURIComponent(data.reviewId)}`);
}
export function listDiscussion(input: unknown) {
  const data = unwrap(input) as { courseId: string; lessonId?: string };
  return apiGet(`engagement/courses/${encodeURIComponent(data.courseId)}/discussions`, { lessonId: data.lessonId });
}
export function createDiscussionPost(input: unknown) {
  const data = unwrap(input) as { courseId: string } & Record<string, unknown>;
  const { courseId: _courseId, ...body } = data;
  return apiPost(`engagement/courses/${encodeURIComponent(data.courseId)}/discussions`, body);
}
export function deleteDiscussionPost(input: unknown) {
  const data = unwrap(input) as { postId: string };
  return apiDelete(`engagement/discussions/${encodeURIComponent(data.postId)}`);
}
export function reportContent(input: unknown) {
  return apiPost("engagement/reports", unwrap(input));
}
export function toNotificationsView(result: ApiRow): ApiRow {
  return {
    ...result,
    items: mapApiRows((result.items ?? []) as ApiRow[], (item) => ({
      ...item,
      created_date: item.createdAt,
    })),
  };
}
export function listMyNotifications() {
  return apiGet<ApiRow>("engagement/notifications").then(toNotificationsView);
}
export function markNotificationsRead(input: unknown) {
  return apiPost("engagement/notifications/read", unwrap(input));
}
export function markUnreadSince(input: unknown) {
  return apiPost("engagement/notifications/read-since", unwrap(input));
}
