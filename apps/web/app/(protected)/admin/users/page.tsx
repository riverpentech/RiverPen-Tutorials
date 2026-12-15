import { redirect } from "next/navigation";
import UsersClient from "./UsersClient";
import { toAppUser } from "@/files/admin.functions";
import type { ApiRow } from "@/files/api-shapes";
import { serverApiJson } from "@/lib/server-api";

export default async function AdminUsersPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("admin/users");
  if (status === 401) redirect("/signin?next=%2Fadmin%2Fusers");
  if (status !== 200 || !data) throw new Error(`Could not load users (${status}).`);
  return <UsersClient initialData={data.map(toAppUser)} />;
}
