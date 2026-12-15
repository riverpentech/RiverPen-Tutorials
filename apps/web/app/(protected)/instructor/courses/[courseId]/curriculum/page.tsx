import { notFound, redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import type { ApiRow } from "@/files/api-shapes";
import CurriculumClient from "./CurriculumClient";

export default async function CurriculumPage({ params }: { params: Promise<{ courseId: string }> }) {
  const { courseId } = await params;
  const { data, status } = await serverApiJson<ApiRow>(`instructor/courses/${encodeURIComponent(courseId)}/editor`);
  if (status === 401) redirect("/signin?next=%2Finstructor%2Fcourses");
  if (status === 404) notFound();
  if (status !== 200 || !data) throw new Error(`Could not load course curriculum (${status}).`);
  return <CurriculumClient courseId={courseId} initialData={data} />;
}
