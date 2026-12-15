import { apiGet, apiPost } from "@/lib/api-client";
import { mapApiRows, type ApiRow } from "@/files/api-shapes";

const unwrap = (input: unknown) =>
  input && typeof input === "object" && "data" in input
    ? (input as { data: unknown }).data
    : input;

export function getMpesaReadiness() {
  return apiGet("payments/mpesa/readiness");
}
export function initiateCoursePayment(input: unknown) {
  const data = unwrap(input) as { courseId: string; phone?: string; phoneNumber?: string };
  return apiPost(`payments/courses/${encodeURIComponent(data.courseId)}/initiate`, {
    phoneNumber: data.phoneNumber ?? data.phone,
  });
}
export function checkPaymentStatus(input: unknown) {
  const data = unwrap(input) as { paymentId: string };
  return apiPost<ApiRow>(`payments/${encodeURIComponent(data.paymentId)}/status`).then((payment) => ({
    ...payment,
    status: String(payment.status).toLowerCase(),
  }));
}
export function toMyPaymentView(item: ApiRow): ApiRow {
      const course = item.course as ApiRow | null | undefined;
      return ({
      ...item,
      status: String(item.status).toLowerCase(),
      created_date: item.createdAt,
      course_title: course?.title ?? "",
    });
}
export function getMyPayments() {
  return apiGet<ApiRow[]>("payments/me").then((items) => mapApiRows(items, toMyPaymentView));
}
export function toPaymentView(item: ApiRow): ApiRow {
      const learner = item.learner as ApiRow | null | undefined;
      const course = item.course as ApiRow | null | undefined;
      return ({
      ...item,
      status: String(item.status).toLowerCase(),
      learner_email: learner?.email ?? "",
      course_title: course?.title ?? "",
      created_date: item.createdAt,
      mpesa_receipt: item.receiptNumber,
      checkout_request_id: item.checkoutRequestId,
      verified: Boolean(item.verifiedAt),
    });
}

export function toPaymentListView(result: ApiRow): ApiRow {
  return { ...result, items: mapApiRows((result.items ?? []) as ApiRow[], toPaymentView) };
}

export function listPayments(input: unknown = {}) {
  const data = unwrap(input) as Record<string, string | number | undefined>;
  return apiGet<ApiRow>("payments", data).then(toPaymentListView);
}
export function reconcilePayment(input: unknown) {
  const data = unwrap(input) as { paymentId: string };
  return apiPost<ApiRow>(`payments/${encodeURIComponent(data.paymentId)}/status`).then((payment) => ({
    payment: { ...payment, status: String(payment.status).toLowerCase() },
  }));
}
export function recordRefund(input: unknown) {
  const data = unwrap(input) as { paymentId: string; amount: number; reason: string };
  return apiPost(`payments/${encodeURIComponent(data.paymentId)}/refund`, {
    amount: Math.round(data.amount),
    reason: data.reason,
  });
}
export function listRefunds() { return apiGet("payments/refunds"); }
