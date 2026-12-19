import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { ApiRow } from "@/files/api-shapes";
import { CourseDraftInputSchema } from "@riverpen/contracts";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

function editorPayload(input: unknown) {
  const data = unwrap(input) as ApiRow;
  return {
    ...(data.title !== undefined ? { title: data.title } : {}),
    ...(data.difficulty !== undefined ? { difficulty: data.difficulty } : {}),
    ...(data.short_description !== undefined ? { shortDescription: data.short_description } : {}),
    ...(data.description !== undefined ? { description: data.description } : {}),
    ...(data.category_id !== undefined ? { categoryId: data.category_id } : {}),
    ...(data.language !== undefined ? { language: data.language } : {}),
    ...(data.type !== undefined ? { type: data.type } : {}),
    ...(data.content !== undefined ? { content: data.content } : {}),
    ...(data.objectives !== undefined ? { objectives: data.objectives } : {}),
    ...(data.prerequisites !== undefined
      ? { prerequisites: Array.isArray(data.prerequisites) ? data.prerequisites : String(data.prerequisites).split(/\r?\n/).map((value) => value.trim()).filter(Boolean) }
      : {}),
    ...(data.target_audience !== undefined ? { targetAudience: data.target_audience } : {}),
    ...(data.faqs !== undefined ? { faqs: data.faqs } : {}),
    ...(data.grants_certificate !== undefined ? { grantsCertificate: data.grants_certificate } : {}),
    ...(data.grantsCertificate !== undefined ? { grantsCertificate: data.grantsCertificate } : {}),
    ...(data.ref_id !== undefined ? { refId: data.ref_id } : {}),
    ...(data.refId !== undefined ? { refId: data.refId } : {}),
    ...(data.estimated_duration !== undefined ? { estimatedDuration: Number(data.estimated_duration) } : {}),
    ...(data.price !== undefined ? { price: Number(data.price) } : {}),
    ...(data.currency !== undefined ? { currency: data.currency } : {}),
    ...(data.thumbnail_url !== undefined ? { thumbnailUrl: data.thumbnail_url } : {}),
    ...(data.section_id !== undefined ? { sectionId: data.section_id } : {}),
    ...(data.sectionId !== undefined ? { sectionId: data.sectionId } : {}),
    ...(data.lesson_id !== undefined ? { lessonId: data.lesson_id } : {}),
    ...(data.lessonId !== undefined ? { lessonId: data.lessonId } : {}),
    ...(data.is_free_preview !== undefined ? { isFreePreview: data.is_free_preview } : {}),
    ...(data.is_mandatory !== undefined ? { isMandatory: data.is_mandatory } : {}),
    ...(data.duration_minutes !== undefined ? { durationMinutes: Number(data.duration_minutes) } : {}),
    ...(data.external_url !== undefined ? { externalUrl: data.external_url } : {}),
    ...(data.media_url !== undefined ? { mediaUrl: data.media_url } : {}),
    ...(data.position !== undefined ? { position: Number(data.position) } : {}),
  };
}

export function getMyCourses() { return apiGet("instructor/courses"); }
export function getInstructorDashboard() { return apiGet("instructor/dashboard"); }
export function createCourse(input: unknown) { return apiPost("instructor/courses", CourseDraftInputSchema.parse(editorPayload(input))); }
export function updateCourseDetails(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiPatch(`instructor/courses/${encodeURIComponent(data.courseId)}`, CourseDraftInputSchema.partial().parse(editorPayload(data)));
}
export function submitCourseForReview(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiPost(`instructor/courses/${encodeURIComponent(data.courseId)}/submit`);
}
export function publishCourse(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiPost(`instructor/courses/${encodeURIComponent(data.courseId)}/publish`);
}
export function archiveCourse(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiPost(`instructor/courses/${encodeURIComponent(data.courseId)}/archive`);
}
export function getCourseForEditor(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiGet(`instructor/courses/${encodeURIComponent(data.courseId)}/editor`);
}
export function saveSection(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiPost(`instructor/courses/${encodeURIComponent(data.courseId)}/sections`, editorPayload(data));
}
export function deleteSection(input: unknown) {
  const data = unwrap(input) as { courseId: string; sectionId: string };
  return apiDelete(`instructor/courses/${encodeURIComponent(data.courseId)}/sections/${encodeURIComponent(data.sectionId)}`);
}
export function reorderSections(input: unknown) {
  const data = unwrap(input) as { courseId: string; ids: string[] };
  return apiPatch(`instructor/courses/${encodeURIComponent(data.courseId)}/sections/order`, {
    ids: data.ids,
  });
}
export function saveLesson(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiPost(`instructor/courses/${encodeURIComponent(data.courseId)}/lessons`, editorPayload(data));
}
export function deleteLesson(input: unknown) {
  const data = unwrap(input) as { courseId: string; lessonId: string };
  return apiDelete(`instructor/courses/${encodeURIComponent(data.courseId)}/lessons/${encodeURIComponent(data.lessonId)}`);
}
export function reorderLessons(input: unknown) {
  const data = unwrap(input) as { courseId: string; sectionId: string; ids: string[] };
  return apiPatch(
    `instructor/courses/${encodeURIComponent(data.courseId)}/sections/${encodeURIComponent(data.sectionId)}/lessons/order`,
    { ids: data.ids },
  );
}
export function deleteCourse(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiDelete(`instructor/courses/${encodeURIComponent(data.courseId)}`);
}
