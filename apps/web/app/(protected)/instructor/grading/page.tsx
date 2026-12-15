import { redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { toGradingSubmissionView } from "@/files/assignment.functions";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";
import GradingClient from "./GradingClient";

export default async function GradingPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("instructor/grading/submissions?status=submitted");
  if (status === 401) redirect("/signin?next=%2Finstructor%2Fgrading");
  if (status !== 200 || !data) throw new Error(`Could not load submissions (${status}).`);
  return <GradingClient initialData={mapApiRows(data, toGradingSubmissionView)} />;
}
