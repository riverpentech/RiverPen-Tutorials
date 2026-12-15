import { redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { normalizeCategories } from "@/files/catalog.functions";
import type { ApiRow } from "@/files/api-shapes";
import NewCourseClient from "./NewCourseClient";

export default async function NewCoursePage() {
  const { data, status } = await serverApiJson<Array<ApiRow & { id: string; name: string }>>("catalog/categories");
  if (status === 401) redirect("/signin?next=%2Finstructor%2Fcourses%2Fnew");
  if (status !== 200 || !data) throw new Error(`Could not load course categories (${status}).`);
  return <NewCourseClient categories={normalizeCategories(data)} />;
}
