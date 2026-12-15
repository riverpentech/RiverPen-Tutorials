import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

export function toMyInstructorApplicationView(result: ApiRow): ApiRow {
    const application = result.application as ApiRow | null;
    const actor = result.actor as ApiRow | null;
    return {
      actor: actor
        ? {
            ...actor,
            full_name: actor.fullName,
            avatarUrl: actor.avatarUrl,
            avatar_url: actor.avatarUrl,
          }
        : null,
      application: application
        ? {
            ...application,
            full_name: application.fullName,
            experience_years: application.experienceYears,
            photo_url: application.photoUrl,
            document_uris: typeof application.documentUris === "string"
              ? JSON.parse(application.documentUris) as string[]
              : application.documentUris ?? [],
            review_note: application.reviewNote,
            submitted_at: application.createdAt,
            status: String(application.status).toLowerCase(),
          }
        : null,
      isInstructor: result.isInstructor,
    };
}

export function getMyInstructorApplication() {
  return apiGet<ApiRow>("instructors/applications/me").then(toMyInstructorApplicationView);
}

export function submitInstructorApplication(input: unknown) {
  const data = unwrap(input) as ApiRow;
  return apiPost("instructors/applications/me", {
    fullName: data.full_name ?? data.fullName,
    phone: data.phone,
    expertise: data.expertise,
    bio: data.bio,
    qualifications: data.qualifications,
    certifications: data.certifications,
    experienceYears: Number(data.experience_years ?? data.experienceYears ?? 0),
    photoUrl: data.photo_url ?? data.photoUrl,
    documentUris: data.document_uris ?? data.documentUris ?? [],
  });
}

export function updateMyProfile(input: unknown) {
  const data = unwrap(input) as ApiRow;
  return apiPatch("instructors/profile/me", {
    fullName: data.full_name ?? data.fullName,
    headline: data.headline,
    bio: data.bio,
    phone: data.phone,
    avatarUrl: data.avatar_url ?? data.avatarUrl,
  });
}

export function toInstructorApplicationView(application: ApiRow): ApiRow {
    return {
      ...application,
      full_name: application.fullName,
      experience_years: application.experienceYears,
      review_note: application.reviewNote,
      document_uris: typeof application.documentUris === "string"
        ? JSON.parse(application.documentUris) as string[]
        : application.documentUris ?? [],
      email: application.email,
      status: String(application.status).toLowerCase(),
      submitted_at: application.createdAt,
    };
}

export function listInstructorApplications(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | undefined>;
  return apiGet<ApiRow[]>("admin/instructor-applications", data).then((items) =>
    mapApiRows(items, toInstructorApplicationView),
  );
}

export function reviewInstructorApplication(input: unknown) {
  const data = unwrap(input) as { applicationId: string; decision?: string; note?: string };
  return apiPost(`admin/instructor-applications/${encodeURIComponent(data.applicationId)}/review`, {
    decision: data.decision?.toUpperCase(),
    note: data.note,
  });
}

export function toCourseLearnerView(item: ApiRow): ApiRow {
      const learner = item.learner as ApiRow | null | undefined;
      return ({
      ...item,
      learner_name: learner?.fullName ?? "",
      learner_email: learner?.email ?? "",
      progress_percent: item.progressPercent,
      completed_count: item.completedCount,
      enrolled_at: item.enrolledAt,
    });
}
export function getCourseLearners(input: unknown) {
  const data = unwrap(input) as { courseId: string };
  return apiGet<ApiRow[]>(`instructors/courses/${encodeURIComponent(data.courseId)}/learners`).then((items) =>
    mapApiRows(items, toCourseLearnerView),
  );
}

export function toInstructorAnalyticsView(result: ApiRow): ApiRow {
  return {
    ...result,
    rows: mapApiRows((result.rows ?? []) as ApiRow[], (row) => ({
      ...row,
      id: row.courseId,
      review_count: row.reviewCount ?? 0,
    })),
  };
}

export function getInstructorAnalytics(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | undefined>;
  return apiGet<ApiRow>("instructors/analytics", data).then(toInstructorAnalyticsView);
}
