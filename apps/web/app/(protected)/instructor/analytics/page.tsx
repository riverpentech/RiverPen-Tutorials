"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import Link from "next/link";
import { getInstructorAnalytics } from "@/files/instructor.functions";
import PageHeader from "@/components/shared/PageHeader";
import StatCard from "@/components/shared/StatCard";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import ProgressBar from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";

export default function InstructorAnalyticsPage() {
  const { data, isLoading } = useServerQuery(getInstructorAnalytics, ["instructor-analytics"], {});

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="Analytics"
        description="How your courses are performing."
      />

      {isLoading ? (
        <LoadingBlock label="Crunching the numbers" />
      ) : !data?.rows?.length ? (
        <EmptyState
          title="No data yet"
          description="Analytics appear once you have courses with enrolments."
          action={<Button asChild className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]"><Link href="/instructor/courses">My courses</Link></Button>}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total learners" value={data.totals.learners} />
            <StatCard label="Completions" value={data.totals.completed} />
            <StatCard label="Average progress" value={`${data.totals.averageProgress}%`} />
            <StatCard label="Revenue" value={formatPrice(data.totals.revenue)} />
          </div>

          <div className="overflow-hidden rounded-xl border border-border/80">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Course</th>
                  <th className="px-4 py-3 font-semibold">Learners</th>
                  <th className="px-4 py-3 font-semibold">Completion</th>
                  <th className="px-4 py-3 font-semibold">Rating</th>
                  <th className="px-4 py-3 font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {data.rows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3">
                      <Link href={`/instructor/courses/${encodeURIComponent(row.id)}/analytics`} className="font-medium hover:text-primary">
                        {row.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{row.learners}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={row.completionRate} className="w-20" />
                        <span className="text-xs text-muted-foreground">{row.completionRate}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">{Number(row.rating || 0).toFixed(1)} ({row.review_count})</td>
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