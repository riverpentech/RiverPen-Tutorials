import Link from "next/link";
import { serverApiJson } from "@/lib/server-api";
import type { ApiRow } from "@/files/api-shapes";
import PageHeader from "@/components/shared/PageHeader";
import StatCard from "@/components/shared/StatCard";
import EmptyState from "@/components/shared/EmptyState";
import ProgressBar from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";

type AnalyticsResponse = {
  rows: ApiRow[];
  totals: ApiRow;
};

export default async function InstructorAnalyticsPage() {
  const { data, status } = await serverApiJson<AnalyticsResponse>("instructors/analytics");
  if (status !== 200 || !data) throw new Error(`Could not load instructor analytics (${status}).`);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Teaching" title="Analytics" description="How your courses are performing." />
      {!data.rows.length ? (
        <EmptyState
          title="No data yet"
          description="Analytics appear once you have courses with enrolments."
          action={<Button asChild><Link href="/instructor/courses">My courses</Link></Button>}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total learners" value={data.totals.learners ?? 0} />
            <StatCard label="Completions" value={data.totals.completed ?? 0} />
            <StatCard label="Average progress" value={`${data.totals.averageProgress ?? 0}%`} />
            <StatCard label="Revenue" value={formatPrice(data.totals.revenue ?? 0)} />
          </div>
          <div className="overflow-x-auto rounded-xl border border-border/80">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
                <tr><th className="px-4 py-3">Course</th><th className="px-4 py-3">Learners</th><th className="px-4 py-3">Completion</th><th className="px-4 py-3">Rating</th><th className="px-4 py-3">Revenue</th></tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {data.rows.map((row) => (
                  <tr key={row.courseId}>
                    <td className="px-4 py-3"><Link href={`/instructor/courses/${encodeURIComponent(row.courseId)}/analytics`} className="font-medium hover:text-primary">{row.title}</Link></td>
                    <td className="px-4 py-3">{row.learners}</td>
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><ProgressBar value={row.completionRate} className="w-20" /><span className="text-xs text-muted-foreground">{row.completionRate}%</span></div></td>
                    <td className="px-4 py-3">{Number(row.rating || 0).toFixed(1)} ({row.reviewCount || 0})</td>
                    <td className="px-4 py-3">{formatPrice(row.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
