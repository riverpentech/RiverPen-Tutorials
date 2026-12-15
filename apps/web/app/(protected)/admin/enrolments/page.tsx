import { redirect } from "next/navigation";
import EnrolmentsClient from "./EnrolmentsClient";
import { toAdminEnrolment } from "@/files/enrolment.functions";
import type { ApiRow } from "@/files/api-shapes";
import { serverApiJson } from "@/lib/server-api";

export default async function AdminEnrolmentsPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("admin/enrolments");
  if (status === 401) redirect("/signin?next=%2Fadmin%2Fenrolments");
  if (status !== 200 || !data) throw new Error(`Could not load enrolments (${status}).`);
  return <EnrolmentsClient initialData={data.map(toAdminEnrolment)} />;
}
