import { redirect } from "next/navigation";
import AdminCoursesClient from "./CoursesClient";
import { toAdminCourse } from "@/files/admin.functions";
import type { ApiRow } from "@/files/api-shapes";
import { serverApiJson } from "@/lib/server-api";

export default async function AdminCoursesPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("admin/courses?status=submitted");
  if (status === 401) redirect("/signin?next=%2Fadmin%2Fcourses");
  if (status !== 200 || !data) throw new Error(`Could not load course moderation queue (${status}).`);
  return <AdminCoursesClient initialData={data.map(toAdminCourse)} />;
}
