import Link from "next/link";
import { redirect } from "next/navigation";
import PageHeader from "@/components/shared/PageHeader";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { serverApiRequest } from "@/lib/server-api";
import { toAssessmentView } from "@/files/assessment.functions";
import { toAssignmentView } from "@/files/assignment.functions";
import type { ApiRow } from "@/files/api-shapes";

export default async function ResultsPage() {
  const [assessmentResponse, assignmentResponse] = await Promise.all([
    serverApiRequest("assessments/my"),
    serverApiRequest("assignments/my"),
  ]);
  if (assessmentResponse.status === 401 || assignmentResponse.status === 401) {
    redirect("/signin?next=%2Fresults");
  }
  if (!assessmentResponse.ok || !assignmentResponse.ok) {
    throw new Error("Could not load your grades and results.");
  }
  const assessments = ((await assessmentResponse.json()) as ApiRow[]).map(toAssessmentView);
  const assignments = ((await assignmentResponse.json()) as ApiRow[]).map(toAssignmentView);
  const quizRows = assessments.filter((assessment) => assessment.attemptsUsed > 0);
  const gradedAssignments = assignments.filter((assignment) => assignment.graded);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Record" title="Grades and results" />
      <section>
        <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">Quiz and exam results</h2>
        {!quizRows.length ? (
          <div className="mt-3"><EmptyState title="No quiz results yet" description="Your submitted assessment results will appear here." action={<Button asChild variant="outline"><Link href="/assessments">Assessments</Link></Button>} /></div>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-border/80">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Assessment</th><th className="px-4 py-3">Course</th><th className="px-4 py-3">Best score</th><th className="px-4 py-3">Outcome</th></tr></thead>
              <tbody className="divide-y divide-border/70 bg-card">
                {quizRows.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.title}</td><td className="px-4 py-3 text-muted-foreground">{row.course_title}</td><td className="px-4 py-3 font-semibold">{Math.round(row.bestPercentage)}%</td><td className="px-4 py-3"><span className={row.passed ? "text-success" : "text-danger"}>{row.passed ? "Passed" : "Below pass mark"}</span></td></tr>)}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section>
        <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">Assignment grades</h2>
        {!gradedAssignments.length ? (
          <div className="mt-3"><EmptyState title="No graded assignments yet" description="Feedback from instructors will appear here." action={<Button asChild variant="outline"><Link href="/assignments">Assignments</Link></Button>} /></div>
        ) : (
          <div className="mt-3 space-y-3">
            {gradedAssignments.map((assignment) => (
              <div key={assignment.id} className="surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><p className="text-sm font-semibold">{assignment.title}</p><p className="text-xs text-muted-foreground">{assignment.course_title}</p></div>
                  <p className="font-heading text-lg font-bold">{assignment.latest.grade}<span className="text-xs font-medium text-muted-foreground">/{assignment.max_marks}</span></p>
                </div>
                {assignment.latest.feedback && <p className="mt-2 rounded-lg bg-secondary/60 p-3 text-sm text-muted-foreground">{assignment.latest.feedback}</p>}
                <p className="mt-2 text-xs text-muted-foreground">Graded {formatDate(assignment.latest.graded_at)}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
