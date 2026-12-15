"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "@/lib/notifications";
import { listPayments, recordRefund, reconcilePayment } from "@/files/payment.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import QueryState from "@/components/shared/QueryState";
import StatusBadge from "@/components/shared/StatusBadge";
import StatCard from "@/components/shared/StatCard";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime, formatPrice } from "@/lib/format";
import type { ApiRow } from "@/files/api-shapes";

export default function PaymentsClient({ initialData }: { initialData: ApiRow }) {
  const { data, isLoading, error, refetch } = useClientQuery(listPayments, ["admin-payments"], { limit: 50 }, { initialData });
  const reconcile = reconcilePayment;
  const refund = recordRefund;
  const queryClient = useQueryClient();
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ amount: "", reason: "" });

  const reconcileMutation = useMutation<string, Awaited<ReturnType<typeof reconcilePayment>>>({
    mutationFn: (paymentId) => reconcile({ data: { paymentId } }),
    onSuccess: (result) => {
      toast.success(`Daraja reports: ${result.payment.status}`);
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
    },
    onError: (error) => toast.error(error?.message || "Reconciliation failed."),
  });

  const refundMutation = useMutation({
    mutationFn: (payload) => refund({ data: payload }),
    onSuccess: () => {
      toast.success("Refund recorded.");
      setTarget(null);
      queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
    },
    onError: (error) => toast.error(error?.message || "The refund could not be recorded."),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Payments"
        description="Every M-Pesa transaction with its Daraja identifiers. Reconciliation asks Safaricom for the true state of a transaction."
        actions={
          <Button size="sm" variant="outline" onClick={() => refetch()}>
            <RefreshCw className="mr-1 h-3.5 w-3.5" /> Refresh
          </Button>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading payments" />
      ) : error && !data ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="Payments could not be loaded"
        >
          {null}
        </QueryState>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Confirmed volume (page)" value={formatPrice(data?.totals?.successful ?? 0)} />
            <StatCard label="Pending" value={data?.totals?.pending ?? 0} />
            <StatCard label="Failed / cancelled" value={data?.totals?.failed ?? 0} />
          </div>

          <div className="overflow-hidden rounded-xl border border-border/80">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Learner</th>
                  <th className="px-4 py-3 font-semibold">Course</th>
                  <th className="px-4 py-3 font-semibold">Amount</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Daraja</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {(data?.items || []).map((payment) => (
                  <tr key={payment.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{payment.learner_email}</p>
                      <p className="text-xs text-muted-foreground">{formatDateTime(payment.created_date)}</p>
                    </td>
                    <td className="px-4 py-3">{payment.course_title}</td>
                    <td className="px-4 py-3 font-semibold">{formatPrice(payment.amount, payment.currency)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={payment.status} />
                      {payment.verified && <p className="mt-1 text-[10px] font-semibold uppercase text-success">verified</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {payment.mpesa_receipt || payment.checkout_request_id || "—"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        {["pending", "initiated"].includes(payment.status) && (
                          <Button size="sm" variant="outline" onClick={() => reconcileMutation.mutate(payment.id)}>
                            Reconcile
                          </Button>
                        )}
                        {payment.status === "successful" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setForm({ amount: String(payment.amount), reason: "" });
                              setTarget(payment);
                            }}
                          >
                            Refund
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {target && (
        <Dialog open onOpenChange={() => setTarget(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base">Record a refund</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              This records the refund against the payment and notifies the audit log. Reversing funds in M-Pesa is done
              from the Daraja/Safaricom side; record the reference here.
            </p>
            <div className="space-y-3">
              <div>
                <Label htmlFor="r-amount">Amount</Label>
                <Input id="r-amount" type="number" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="r-reason">Reason</Label>
                <Textarea id="r-reason" rows={3} value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} className="mt-1.5" />
              </div>
              <p className="text-sm text-muted-foreground">
                Recording a refund also revokes the learner&apos;s course access.
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button>
              <Button
                disabled={!form.reason.trim() || Number(form.amount) <= 0 || refundMutation.isPending}
                onClick={() =>
                  refundMutation.mutate({
                    paymentId: target.id,
                    amount: Number(form.amount),
                    reason: form.reason,
                  })
                }
              >
                Record refund
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
