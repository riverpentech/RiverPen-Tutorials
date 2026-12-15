import { redirect } from "next/navigation";
import NotificationsClient from "./NotificationsClient";
import type { ApiRow } from "@/files/api-shapes";
import { serverApiJson } from "@/lib/server-api";

export default async function NotificationsPage() {
  const result = await serverApiJson<ApiRow>("engagement/notifications").catch(() => null);
  if (result?.status === 401) redirect("/signin?next=%2Fnotifications");
  return <NotificationsClient />;
}
