import { redirect } from "next/navigation";
import SettingsClient from "./SettingsClient";
import type { ApiRow } from "@/files/api-shapes";
import { serverApiJson } from "@/lib/server-api";

export default async function SettingsPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("admin/settings");
  if (status === 401) redirect("/signin?next=%2Fadmin%2Fsettings");
  if (status !== 200 || !data) throw new Error(`Could not load settings (${status}).`);
  return <SettingsClient initialData={data} />;
}
