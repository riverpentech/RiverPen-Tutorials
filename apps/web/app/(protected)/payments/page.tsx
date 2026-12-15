import { redirect } from "next/navigation";
import { serverApiJson } from "@/lib/server-api";
import { toMyPaymentView } from "@/files/payment.functions";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";
import PaymentsClient from "./PaymentsClient";

export default async function PaymentsPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("payments/me");
  if (status === 401) redirect("/signin?next=%2Fpayments");
  if (status !== 200 || !data) throw new Error(`Could not load payments (${status}).`);
  return <PaymentsClient initialData={mapApiRows(data, toMyPaymentView)} />;
}
