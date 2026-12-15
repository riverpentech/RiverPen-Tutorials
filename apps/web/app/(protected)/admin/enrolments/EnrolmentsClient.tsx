"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { toast } from "@/lib/notifications";
import { listEnrolments, setEnrolmentStatus } from "@/files/enrolment.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import QueryState from "@/components/shared/QueryState";
import StatusBadge from "@/components/shared/StatusBadge";
import ProgressBar from "@/components/shared/ProgressBar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate } from "@/lib/format";
import type { ApiRow } from "@/files/api-shapes";

const STATUSES = ["all", "active", "completed", "pending_payment", "cancelled", "suspended", "refunded"];

export default function EnrolmentsClient({ initialData }: { initialData: ApiRow[] }) {
  const [status, setStatus] = useState("all");
  const { data, isLoading, error, refetch } = useClientQuery(listEnrolments, ["admin-enrolments", status], status === "all" ? {} : { status }, { initialData: status === "all" ? initialData : undefined });
  const update = setEnrolmentStatus;
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (payload) => update({ data: payload }),
    onSuccess: () => {
      toast.success("Enrolment updated.");
      queryClient.invalidateQueries({ queryKey: ["admin-enrolments"] });
    },
    onError: (error) => toast.error(error?.message || "The enrolment could not be updated."),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Enrolments"
        description="Enrolment state controls course access. Only a verified payment, a free enrolment or an administrator can change it."
        actions={
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUSES.map((value) => (
                <SelectItem key={value} value={value} className="capitalize">{value.replace("_", " ")}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading enrolments" />
      ) : error && !(data || []).length ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="Enrolments could not be loaded"
        >
          {null}
        </QueryState>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Learner</th>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Progress</th>
                <th className="px-4 py-3 font-semibold">Enrolled</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {(data || []).map((enrolment) => (
                <tr key={enrolment.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{enrolment.learner_name || "Learner"}</p>
                    <p className="text-xs text-muted-foreground">{enrolment.learner_email}</p>
                  </td>
                  <td className="px-4 py-3">{enrolment.course_title}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <ProgressBar value={enrolment.progress_percent} className="w-16" />
                      <span className="text-xs text-muted-foreground">{Math.round(enrolment.progress_percent || 0)}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(enrolment.enrolled_at || enrolment.created_date)}</td>
                  <td className="px-4 py-3"><StatusBadge status={enrolment.status} /></td>
                  <td className="px-4 py-3">
                    <Select
                      value={enrolment.status}
                      onValueChange={(value) => mutation.mutate({ enrolmentId: enrolment.id, status: value })}
                    >
                      <SelectTrigger className="h-8 w-36"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {["active", "completed", "suspended", "cancelled", "refunded"].map((value) => (
                          <SelectItem key={value} value={value} className="capitalize">{value}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
