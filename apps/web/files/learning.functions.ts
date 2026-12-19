import { apiGet, apiPost } from "@/lib/api-client";
import { ApiRow, mapApiRows } from "@/files/api-shapes";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

export function getLearningSession(input: { courseId: string; lessonId?: string }) {
  const data = unwrap(input) as { courseId: string; lessonId?: string };
  return apiGet<ApiRow>(`learning/courses/${encodeURIComponent(data.courseId)}/session`, {
    lessonId: data.lessonId,
  }).then((result): ApiRow => ({
    ...result,
    ...result,
    course: {
      ...result.course,
      instructor_name: result.course?.instructor?.fullName ?? result.course?.instructorName ?? "RiverPen Instructor",
    },
    lesson: result.activeLesson
      ? {
          ...result.activeLesson,
          media_url: result.activeLesson.mediaUrl
            ? /^https?:\/\//i.test(String(result.activeLesson.mediaUrl))
              ? result.activeLesson.mediaUrl
              : `/api/backend/files/private/${encodeURIComponent(String(result.activeLesson.mediaUrl))}`
            : null,
          external_url: result.activeLesson.externalUrl,
          resources: mapApiRows(result.activeLesson.resources ?? [], (resource) => ({
            ...resource,
            file_uri: resource.fileUri,
            file_name: resource.fileName ?? resource.title,
            downloadable: resource.isDownloadable,
          })),
        }
      : null,
    sections: mapApiRows(result.sections ?? [], (section) => ({
      ...section,
      lessons: mapApiRows(section.lessons ?? [], (lesson) => ({
        ...lesson,
        duration: lesson.durationMinutes ?? 0,
      })),
    })),
    progress: {
      percent: result.progressPercent ?? 0,
      completed: result.completedLessons ?? 0,
      total: result.totalLessons ?? 0,
    },
    enrolment: result.enrolment
      ? { ...result.enrolment, status: String(result.enrolment.status).toLowerCase() }
      : null,
    preview: result.preview ?? false,
  }));
}

export function setLessonCompletion(input: unknown) {
  const data = unwrap(input) as { courseId: string; lessonId: string; completed: boolean };
  return apiPost<ApiRow>(`learning/courses/${encodeURIComponent(data.courseId)}/lessons/${encodeURIComponent(data.lessonId)}/complete`, {
    completed: data.completed,
  }).then((result) => ({ ...result, finished: result.enrolment?.status === "COMPLETED" }));
}

export function saveLessonPosition(input: unknown) {
  const data = unwrap(input) as { courseId: string; lessonId: string; position: number; seconds?: number };
  return apiPost(`learning/courses/${encodeURIComponent(data.courseId)}/lessons/${encodeURIComponent(data.lessonId)}/position`, {
    position: data.position,
    ...(data.seconds !== undefined ? { seconds: data.seconds } : {}),
  });
}

export function getLearnerDashboard() {
  return apiGet("learning/dashboard");
}
