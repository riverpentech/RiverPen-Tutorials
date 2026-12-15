import { redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { toInstructorApplicationView } from "@/files/instructor.functions";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";
import InstructorsClient from "./InstructorsClient";

export default async function InstructorVerificationPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("admin/instructor-applications");
  if (status === 401) redirect("/signin?next=%2Fadmin%2Finstructors");
  if (status !== 200 || !data) throw new Error(`Could not load instructor applications (${status}).`);
  return <InstructorsClient initialData={mapApiRows(data, toInstructorApplicationView)} />;
}
