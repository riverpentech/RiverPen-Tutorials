"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import Link from "next/link";
import { Upload } from "lucide-react";
import { getMyAssignments } from "@/files/assignment.functions";
import PageHeader from "@/components/shared/PageHeader";
import EmptyState from "@/components/shared/EmptyState";
import LoadingBlock from "@/components/shared/LoadingBlock";
import StatusBadge from "@/components/shared/StatusBadge";
import SubmitAssignmentDialog from "@/components/dashboard/SubmitAssignmentDialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

export default function AssignmentsPage() {
  const { data, isLoading } = useServerQuery(getMyAssignments, ["my-assignments"]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Assessment"
        title="Assignments"
      />

      {isLoading ? (
        <LoadingBlock label="Loading assignments" />
      ) : !data?.length ? (
        <EmptyState
          title="No assignments yet"
          description="When they're due they're due."
          action={<Button asChild variant="outline" className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]">
            <Link href="/my-courses">My courses</Link>
          </Button>}
        />
      ) : (
        <div className="space-y-4">
          {data.map((assignment) => (
            <div key={assignment.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-heading text-base font-bold">{assignment.title}</p>
                  <p className="text-xs text-muted-foreground">{assignment.course_title}</p>
                </div>
                <div className="flex items-center gap-2">
                  {assignment.latest ? <StatusBadge status={assignment.latest.status} /> : <StatusBadge status="pending" label="Not submitted" />}
                  {assignment.isOverdue && !assignment.latest && <StatusBadge status="failed" label="Overdue" />}
                </div>
              </div>

              <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{assignment.instructions}</p>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                <span>Max marks: {assignment.max_marks}</span>
                {assignment.due_date && <span>Due {formatDateTime(assignment.due_date)}</span>}
                <span>Accepts: {assignment.allowed_file_types}</span>
              </div>

              {assignment.latest?.status === "graded" && (
                <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm dark:border-emerald-500/20 dark:bg-emerald-500/10">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                    Graded {assignment.latest.grade}/{assignment.max_marks}
                  </p>
                  {assignment.latest.feedback && (
                    <p className="mt-1 text-emerald-800/80 dark:text-emerald-200/80">{assignment.latest.feedback}</p>
                  )}
                </div>
              )}

              <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-4">
                <span className="text-xs text-muted-foreground">
                  {assignment.mySubmissions.length
                    ? `${assignment.mySubmissions.length} submission${assignment.mySubmissions.length > 1 ? "s" : ""} · last ${formatDateTime(assignment.latest.submitted_at)}`
                    : "No submission yet"}
                </span>
                <SubmitAssignmentDialog
                  assignment={assignment}
                  trigger={
                    <Button size="sm" variant={assignment.latest ? "outline" : "default"}>
                      <Upload className="mr-1 h-3.5 w-3.5" />
                      {assignment.latest ? "Submit again" : "Submit work"}
                    </Button>
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}