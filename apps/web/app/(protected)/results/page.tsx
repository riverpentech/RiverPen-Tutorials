"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import Link from "next/link";
import { getMyAssessments } from "@/files/assessment.functions";
import { getMyAssignments } from "@/files/assignment.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";

export default function ResultsPage() {
  const assessments = useServerQuery(getMyAssessments, ["my-assessments"]);
  const assignments = useServerQuery(getMyAssignments, ["my-assignments"]);

  const quizRows = (assessments.data || []).filter((assessment) => assessment.attemptsUsed > 0);
  const gradedAssignments = (assignments.data || []).filter((assignment) => assignment.graded);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Record"
        title="Grades and results"
      />

      <section>
        <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">Quiz and exam results</h2>
        {assessments.isLoading ? (
          <div className="mt-3"><LoadingBlock label="Loading results" /></div>
        ) : !quizRows.length ? (
          <div className="mt-3">
            <EmptyState
              title="No quiz results yet"
              description="Don't worry, you'll get quizzed soon."
              action={<Button asChild variant="outline" className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]">
                <Link href="/assessments">Assessments</Link>
              </Button>}
            />
          </div>
        ) : (
          <div className="mt-3 overflow-hidden rounded-xl border border-border/80">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Assessment</th>
                  <th className="px-4 py-3 font-semibold">Course</th>
                  <th className="px-4 py-3 font-semibold">Best score</th>
                  <th className="px-4 py-3 font-semibold">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {quizRows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-medium">{row.title}</td>
                    <td className="px-4 py-3 text-muted-foreground">{row.course_title}</td>
                    <td className="px-4 py-3 font-semibold">{Math.round(row.bestPercentage)}%</td>
                    <td className="px-4 py-3">
                      <span className={row.passed ? "text-emerald-600" : "text-rose-500"}>
                        {row.passed ? "Passed" : "Below pass mark"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">Assignment grades</h2>
        {assignments.isLoading ? (
          <div className="mt-3"><LoadingBlock label="Loading grades" /></div>
        ) : !gradedAssignments.length ? (
          <div className="mt-3">
            <EmptyState
              title="No graded assignments yet"
              description="You're lucky you don't have any yet."
              action={<Button asChild variant="outline" className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]">
                <Link href="/assignments">Assignments</Link>
              </Button>}
            />
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {gradedAssignments.map((assignment) => (
              <div key={assignment.id} className="surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{assignment.title}</p>
                    <p className="text-xs text-muted-foreground">{assignment.course_title}</p>
                  </div>
                  <p className="font-heading text-lg font-bold">
                    {assignment.latest.grade}
                    <span className="text-xs font-medium text-muted-foreground">/{assignment.max_marks}</span>
                  </p>
                </div>
                {assignment.latest.feedback && (
                  <p className="mt-2 rounded-lg bg-secondary/60 p-3 text-sm text-muted-foreground">{assignment.latest.feedback}</p>
                )}
                <p className="mt-2 text-xs text-muted-foreground">Graded {formatDate(assignment.latest.graded_at)}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}