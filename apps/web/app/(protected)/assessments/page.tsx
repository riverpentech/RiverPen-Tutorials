import Link from "next/link";
import { redirect } from "next/navigation";
import { ListChecks } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/format";
import { serverApiRequest } from "@/lib/server-api";
import { toAssessmentView } from "@/files/assessment.functions";
import type { ApiRow } from "@/files/api-shapes";

export default async function AssessmentsPage() {
  const response = await serverApiRequest("assessments/my");
  if (response.status === 401) redirect("/signin?next=%2Fassessments");
  if (!response.ok) throw new Error(`Could not load assessments (${response.status}).`);
  const data = ((await response.json()) as ApiRow[]).map(toAssessmentView);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Assessment" title="Quizzes and exams" description="Assessments from the courses you are enrolled in." />
      {!data.length ? (
        <EmptyState title="No assessments available" description="Be on the lookout for new assessments." action={<Button asChild variant="outline"><Link href="/my-courses">My courses</Link></Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((assessment) => {
            const exhausted = assessment.attemptsUsed >= (assessment.max_attempts || 1);
            return (
              <div key={assessment.id} className="surface flex flex-col p-5">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-primary/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">{assessment.type}</span>
                  {assessment.passed && <span className="text-[11px] font-semibold text-success">Passed</span>}
                </div>
                <p className="mt-3 font-heading text-base font-bold leading-snug">{assessment.title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{assessment.course_title}</p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>{assessment.time_limit_minutes ? formatDuration(assessment.time_limit_minutes) : "No time limit"}</span>
                  <span>Pass mark {assessment.pass_mark}%</span>
                  <span>{assessment.attemptsUsed}/{assessment.max_attempts || 1} attempts used</span>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
                  <span className="text-xs text-muted-foreground">{assessment.attemptsUsed > 0 ? `Best: ${Math.round(assessment.bestPercentage)}%` : "Not attempted yet"}</span>
                  <Button asChild size="sm" disabled={exhausted && !assessment.inProgressAttemptId}>
                    <Link href={`/assessments/${encodeURIComponent(assessment.id)}`} className={exhausted && !assessment.inProgressAttemptId ? "pointer-events-none opacity-50" : ""}>
                      <ListChecks className="mr-1 h-3.5 w-3.5" />{assessment.inProgressAttemptId ? "Resume" : exhausted ? "Attempts used" : "Start"}
                    </Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
