"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import { RefreshCw } from "lucide-react";
import { checkPaymentStatus, getMyPayments } from "@/files/payment.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatPrice } from "@/lib/format";

export default function PaymentsPage() {
  const { data, isLoading, refetch } = useServerQuery(getMyPayments, ["my-payments"]);
  const check = (checkPaymentStatus);

  const recheck = async (paymentId) => {
    await check({ data: { paymentId } });
    await refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Billing"
        title="Payments"
        description="Your M-Pesa transactions. Access is granted only after Safaricom confirms a payment."
        actions={
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> Refresh
          </Button>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading payments" />
      ) : !data?.length ? (
        <EmptyState title="No payments yet" description="Payments you make for courses appear here with their status." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Reference</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {data.map((payment) => (
                <tr key={payment.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{payment.course_title}</p>
                    <p className="text-xs text-muted-foreground">{formatDateTime(payment.created_date)}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold">{formatPrice(payment.amount, payment.currency)}</td>
                  <td className="px-4 py-3"><StatusBadge status={payment.status} /></td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{payment.mpesa_receipt || payment.phone || "—"}</td>
                  <td className="px-4 py-3 text-right">
                    {["pending", "initiated"].includes(payment.status) && (
                      <Button size="sm" variant="outline" onClick={() => recheck(payment.id)}>
                        Check status
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}