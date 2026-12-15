import { redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { toModerationQueueView } from "@/files/admin.functions";
import type { ApiRow } from "@/files/api-shapes";
import ModerationClient from "./ModerationClient";

export default async function ModerationPage() {
  const { data, status } = await serverApiJson<ApiRow>("admin/moderation");
  if (status === 401) redirect("/signin?next=%2Fadmin%2Fmoderation");
  if (status !== 200 || !data) throw new Error(`Could not load moderation queue (${status}).`);
  return <ModerationClient initialData={toModerationQueueView(data)} />;
}
