import { redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { toMyInstructorApplicationView } from "@/files/instructor.functions";
import type { ApiRow } from "@/files/api-shapes";
import ProfileClient from "./ProfileClient";

export default async function InstructorProfilePage() {
  const { data, status } = await serverApiJson<ApiRow>("instructors/applications/me");
  if (status === 401) redirect("/signin?next=%2Finstructor%2Fprofile");
  if (status !== 200 || !data) throw new Error(`Could not load your teaching profile (${status}).`);
  return <ProfileClient data={toMyInstructorApplicationView(data)} />;
}
