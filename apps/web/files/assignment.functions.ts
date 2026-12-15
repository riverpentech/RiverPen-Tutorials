import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";
import { SubmitAssignmentSchema } from "@riverpen/contracts";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

export function toAssignmentView(item: ApiRow): ApiRow {
  const submission = (item.latest ?? item.submission ?? null) as ApiRow | null;
  const course = item.course as ApiRow | null | undefined;
  const latest = submission
    ? {
        ...submission,
        status: String(submission.status).toLowerCase(),
        submitted_at: submission.submittedAt,
        file_uri: submission.fileUri,
        file_name: submission.fileName,
        graded_at: submission.gradedAt,
      }
    : null;
  return {
    ...item,
    status: String(item.status).toLowerCase(),
    instructions: item.instructions ?? item.description ?? "",
    due_date: item.dueAt,
    max_marks: item.maxMarks,
    allowed_file_types: Array.isArray(item.allowedFileTypes) ? item.allowedFileTypes.join(", ") : "",
    course_title: course?.title ?? "",
    latest,
    graded: Boolean(latest?.graded_at),
    mySubmissions: latest ? [latest] : [],
  };
}

export function getCourseAssignments(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiGet<ApiRow[]>(`assignments/courses/${encodeURIComponent(data.courseId)}`).then((items) =>
    mapApiRows(items, toAssignmentView),
  );
}

export function submitAssignment(input: unknown) {
  const data = unwrap(input) as { assignmentId: string } & Record<string, unknown>;
  const submission = SubmitAssignmentSchema.parse({
    fileUri: data.file_uri ?? data.fileUri,
    fileName: data.file_name ?? data.fileName,
    note: data.note,
  });
  return apiPost(`assignments/${encodeURIComponent(data.assignmentId)}/submit`, submission);
}

export function getMyAssignments() {
  return apiGet<ApiRow[]>("assignments/my").then((items) => mapApiRows(items, toAssignmentView));
}

export function getMySubmissions() {
  return apiGet<ApiRow[]>("assignments/submissions/my").then((items) =>
    mapApiRows(items, (item) => ({
      ...item,
      submitted_at: item.submittedAt,
      file_uri: item.fileUri,
      file_name: item.fileName,
      assignment: item.assignment && typeof item.assignment === "object"
        ? { ...(item.assignment as ApiRow), max_marks: (item.assignment as ApiRow).maxMarks }
        : null,
    })),
  );
}

export function listAssignmentsForCourse(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiGet<ApiRow[]>(`instructor/courses/${encodeURIComponent(data.courseId)}/assignments`).then((items) =>
    mapApiRows(items, toAssignmentView),
  );
}

export function saveAssignment(input: unknown) {
  const data = unwrap(input) as ApiRow;
  const courseId = String(data.courseId ?? data.course_id ?? "");
  return apiPost(`instructor/courses/${encodeURIComponent(courseId)}/assignments`, {
    assignmentId: data.assignmentId ?? data.id,
    title: data.title,
    instructions: data.instructions ?? data.description,
    maxMarks: Number(data.maxMarks ?? data.max_marks),
    dueAt: data.dueAt ?? data.due_date,
    allowedFileTypes: Array.isArray(data.allowedFileTypes)
      ? data.allowedFileTypes.filter((value): value is string => typeof value === "string")
      : String(data.allowed_file_types ?? "").split(",").map((value) => value.trim()).filter(Boolean),
    latePolicy: data.latePolicy ?? data.late_policy,
    attachments: data.attachments,
  });
}

export function publishAssignment(input: unknown) {
  const data = unwrap(input) as { assignmentId: string };
  return apiPost(`instructor/assignments/${encodeURIComponent(data.assignmentId)}/publish`, data);
}

export function deleteAssignment(input: unknown) {
  const data = unwrap(input) as { assignmentId: string };
  return apiDelete(`instructor/assignments/${encodeURIComponent(data.assignmentId)}`);
}

export function toGradingSubmissionView(item: ApiRow): ApiRow {
      const learner = item.learner as ApiRow | null | undefined;
      const assignment = item.assignment as ApiRow | null | undefined;
      const course = item.course as ApiRow | null | undefined;
      return ({
      ...item,
      status: String(item.status).toLowerCase(),
      submitted_at: item.submittedAt,
      file_uri: item.fileUri,
      file_name: item.fileName,
      learner_name: learner?.fullName ?? "",
      assignment: assignment
        ? { ...assignment, max_marks: assignment.maxMarks }
        : null,
      course_title: course?.title ?? "",
  });
}

export function listSubmissionsForGrading(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | undefined>;
  return apiGet<ApiRow[]>("instructor/grading/submissions", data).then((items) =>
    mapApiRows(items, toGradingSubmissionView),
  );
}

export function gradeSubmission(input: unknown) {
  const data = unwrap(input) as ApiRow;
  const submissionId = String(data.submissionId ?? "");
  return apiPost(`instructor/submissions/${encodeURIComponent(submissionId)}/grade`, {
    grade: Number(data.grade),
    feedback: data.feedback ?? data.note,
  });
}
