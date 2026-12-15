import { redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { toMyInstructorApplicationView } from "@/files/instructor.functions";
import type { ApiRow } from "@/files/api-shapes";
import ApplyClient from "./ApplyClient";

export default async function ApplyPage() {
  const { data, status } = await serverApiJson<ApiRow>("instructors/applications/me");
  if (status === 401) redirect("/signin?next=%2Finstructor%2Fapply");
  if (status !== 200 || !data) throw new Error(`Could not load your application (${status}).`);
  return <ApplyClient data={toMyInstructorApplicationView(data)} />;
}
