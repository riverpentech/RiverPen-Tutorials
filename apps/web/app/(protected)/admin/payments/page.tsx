import { redirect } from "next/navigation";
import PaymentsClient from "./PaymentsClient";
import { toPaymentListView } from "@/files/payment.functions";
import type { ApiRow } from "@/files/api-shapes";
import { serverApiJson } from "@/lib/server-api";

export default async function AdminPaymentsPage() {
  const { data, status } = await serverApiJson<ApiRow>("payments?limit=50");
  if (status === 401) redirect("/signin?next=%2Fadmin%2Fpayments");
  if (status !== 200 || !data) throw new Error(`Could not load payments (${status}).`);
  return <PaymentsClient initialData={toPaymentListView(data)} />;
}
