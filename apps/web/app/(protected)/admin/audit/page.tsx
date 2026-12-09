"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import { getAuditLog } from "@/files/admin.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import { formatDateTime } from "@/lib/format";

export default function AuditPage() {
  const { data, isLoading } = useServerQuery(getAuditLog, ["audit-log"], { limit: 150 });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Audit log"
        description="Every privileged action — approvals, moderation, refunds, configuration — recorded with the actor."
      />

      {isLoading ? (
        <LoadingBlock label="Loading the audit trail" />
      ) : !data?.length ? (
        <EmptyState title="No activity recorded yet" description="Administrative actions will be logged here." />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {data.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{formatDateTime(entry.created_date)}</td>
                  <td className="px-4 py-3 text-xs">{entry.actor_email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{entry.action}</span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{entry.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}