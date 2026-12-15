import { notFound, redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { toAssignmentView } from "@/files/assignment.functions";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";
import AssignmentsClient from "./AssignmentsClient";

export default async function AssignmentsPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const path = `instructor/courses/${encodeURIComponent(courseId)}`;
  const [courseResult, assignmentResult] = await Promise.all([
    serverApiJson<ApiRow>(`${path}/editor`),
    serverApiJson<ApiRow[]>(`${path}/assignments`),
  ]);
  if (courseResult.status === 401 || assignmentResult.status === 401) redirect("/signin?next=%2Finstructor%2Fcourses");
  if (courseResult.status === 404 || assignmentResult.status === 404) notFound();
  if (courseResult.status !== 200 || assignmentResult.status !== 200 || !courseResult.data || !assignmentResult.data) {
    throw new Error(`Could not load course assignments (${courseResult.status}/${assignmentResult.status}).`);
  }
  return <AssignmentsClient courseId={courseId} course={courseResult.data} initialAssignments={mapApiRows(assignmentResult.data, toAssignmentView)} />;
}
