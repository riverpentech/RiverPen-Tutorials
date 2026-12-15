import { serverApiJson } from "@/lib/server-api";
import PageHeader from "@/components/shared/PageHeader";
import EmptyState from "@/components/shared/EmptyState";
import { formatDateTime } from "@/lib/format";

type AuditEntry = {
  id: string;
  created_date: string;
  actor_email?: string | null;
  action: string;
  summary?: string | null;
};

export default async function AuditPage() {
  const { data, status } = await serverApiJson<AuditEntry[]>("admin/audit-logs?limit=150");
  if (status !== 200 || !data) throw new Error(`Could not load the audit trail (${status}).`);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Audit log"
        description="Every privileged action — approvals, moderation, refunds, configuration — recorded with the actor."
      />

      {!data.length ? (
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
                  <td className="px-4 py-3 text-xs">{entry.actor_email || "System"}</td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">{entry.action}</span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{entry.summary || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
