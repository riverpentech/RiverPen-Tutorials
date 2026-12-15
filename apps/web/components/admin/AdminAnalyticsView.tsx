"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import StatCard from "@/components/shared/StatCard";
import { formatPrice } from "@/lib/format";
import type { ApiRow } from "@/files/api-shapes";

export default function AdminAnalyticsView({ data }: { data: ApiRow }) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Users" value={data.totals?.users ?? 0} />
        <StatCard label="Published courses" value={data.totals?.courses ?? 0} />
        <StatCard label="Enrolments" value={data.totals?.enrolments ?? 0} />
        <StatCard label="Completions" value={data.totals?.completed ?? 0} />
        <StatCard label="Payment volume" value={formatPrice(data.totals?.revenue ?? 0)} />
      </div>

      <div className="surface p-6">
        <p className="font-heading text-sm font-bold">Payment volume by month</p>
        <div className="mt-4 h-64 w-full">
          {data.monthly?.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <YAxis tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="volume" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground">No payment records yet.</p>
          )}
        </div>
      </div>

      <div className="surface overflow-hidden">
        <p className="border-b border-border/70 p-4 font-heading text-sm font-bold">Courses by enrolment</p>
        <table className="w-full text-sm">
          <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-semibold">Course</th>
              <th className="px-4 py-3 font-semibold">Instructor</th>
              <th className="px-4 py-3 font-semibold">Learners</th>
              <th className="px-4 py-3 font-semibold">Completed</th>
              <th className="px-4 py-3 font-semibold">Rating</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {(data.byCourse || []).map((row: ApiRow) => (
              <tr key={row.id}>
                <td className="px-4 py-3 font-medium">{row.title}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.instructor_name}</td>
                <td className="px-4 py-3">{row.learners}</td>
                <td className="px-4 py-3">{row.completed}</td>
                <td className="px-4 py-3">{Number(row.rating || 0).toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
