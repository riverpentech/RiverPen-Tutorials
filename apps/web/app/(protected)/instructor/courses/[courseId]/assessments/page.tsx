import { notFound, redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { toAssessmentView } from "@/files/assessment.functions";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";
import AssessmentsClient from "./AssessmentsClient";

export default async function AssessmentsPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const path = `instructor/courses/${encodeURIComponent(courseId)}`;
  const [courseResult, assessmentResult] = await Promise.all([
    serverApiJson<ApiRow>(`${path}/editor`),
    serverApiJson<ApiRow[]>(`${path}/assessments`),
  ]);
  if (courseResult.status === 401 || assessmentResult.status === 401) redirect("/signin?next=%2Finstructor%2Fcourses");
  if (courseResult.status === 404 || assessmentResult.status === 404) notFound();
  if (courseResult.status !== 200 || assessmentResult.status !== 200 || !courseResult.data || !assessmentResult.data) {
    throw new Error(`Could not load course assessments (${courseResult.status}/${assessmentResult.status}).`);
  }
  return <AssessmentsClient courseId={courseId} course={courseResult.data} initialAssessments={mapApiRows(assessmentResult.data, toAssessmentView)} />;
}
