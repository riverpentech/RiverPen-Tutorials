import { redirect } from "next/navigation";
import CategoriesClient from "./CategoriesClient";
import { serverApiJson } from "@/lib/server-api";
import type { ApiRow } from "@/files/api-shapes";

export default async function CategoriesPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("admin/categories");
  if (status === 401) redirect("/signin?next=%2Fadmin%2Fcategories");
  if (status !== 200 || !data) throw new Error(`Could not load categories (${status}).`);
  return <CategoriesClient initialData={data} />;
}
