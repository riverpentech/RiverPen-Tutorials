import Link from "next/link";
import { redirect } from "next/navigation";
import { Upload } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import EmptyState from "@/components/shared/EmptyState";
import StatusBadge from "@/components/shared/StatusBadge";
import SubmitAssignmentDialog from "@/components/dashboard/SubmitAssignmentDialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { serverApiRequest } from "@/lib/server-api";
import { toAssignmentView } from "@/files/assignment.functions";
import type { ApiRow } from "@/files/api-shapes";

export default async function AssignmentsPage() {
  const response = await serverApiRequest("assignments/my");
  if (response.status === 401) redirect("/signin?next=%2Fassignments");
  if (!response.ok) throw new Error(`Could not load assignments (${response.status}).`);
  const data = ((await response.json()) as ApiRow[]).map(toAssignmentView);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Assessment" title="Assignments" />
      {!data.length ? (
        <EmptyState title="No assignments yet" description="Published assignments from your courses appear here." action={<Button asChild variant="outline"><Link href="/my-courses">My courses</Link></Button>} />
      ) : (
        <div className="space-y-4">
          {data.map((assignment) => (
            <div key={assignment.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0"><p className="font-heading text-base font-bold">{assignment.title}</p><p className="text-xs text-muted-foreground">{assignment.course_title}</p></div>
                <div className="flex items-center gap-2">{assignment.latest ? <StatusBadge status={assignment.latest.status} /> : <StatusBadge status="pending" label="Not submitted" />}{assignment.isOverdue && !assignment.latest && <StatusBadge status="failed" label="Overdue" />}</div>
              </div>
              <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{assignment.instructions}</p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground"><span>Max marks: {assignment.max_marks}</span>{assignment.due_date && <span>Due {formatDateTime(assignment.due_date)}</span>}<span>Accepts: {assignment.allowed_file_types}</span></div>
              {assignment.latest?.status === "graded" && <div className="mt-4 rounded-lg border border-success/25 bg-success/10 p-4 text-sm"><p className="font-semibold text-success">Graded {assignment.latest.grade}/{assignment.max_marks}</p>{assignment.latest.feedback && <p className="mt-1 text-success/80">{assignment.latest.feedback}</p>}</div>}
              <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-4">
                <span className="text-xs text-muted-foreground">{assignment.mySubmissions.length ? `${assignment.mySubmissions.length} submission${assignment.mySubmissions.length > 1 ? "s" : ""} · last ${formatDateTime(assignment.latest.submitted_at)}` : "No submission yet"}</span>
                <SubmitAssignmentDialog assignment={assignment} trigger={<Button size="sm" variant={assignment.latest ? "outline" : "default"}><Upload className="mr-1 h-3.5 w-3.5" />{assignment.latest ? "Submit again" : "Submit work"}</Button>} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
