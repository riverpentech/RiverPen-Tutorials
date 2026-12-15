"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { Download } from "lucide-react";
import { toast } from "@/lib/notifications";
import { gradeSubmission, listSubmissionsForGrading } from "@/files/assignment.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import QueryState from "@/components/shared/QueryState";
import StatusBadge from "@/components/shared/StatusBadge";
import GradeDialog from "@/components/GradeDialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

export default function GradingClient({ initialData }: { initialData: import("@/files/api-shapes").ApiRow[] }) {
  const [filter, setFilter] = useState("submitted");
  const { data, isLoading, error, refetch } = useClientQuery(
    listSubmissionsForGrading,
    ["grading", filter],
    filter === "all" ? {} : { status: filter },
    { initialData: filter === "submitted" ? initialData : undefined },
  );
  const [target, setTarget] = useState(null);
  const grade = gradeSubmission;
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (payload) => grade({ data: { submissionId: target.id, ...payload } }),
    onSuccess: () => {
      toast.success("Grade recorded and the learner notified.");
      setTarget(null);
      queryClient.invalidateQueries({ queryKey: ["grading"] });
    },
    onError: (error) => toast.error(error?.message || "The grade could not be saved."),
  });

  const openFile = async (fileUri) => {
    try {
      window.open(`/api/backend/files/private/${encodeURIComponent(fileUri)}`, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("The submitted file could not be opened.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="Grading"
        description="Submissions from your courses, with the learner's file and their note."
        actions={
          <div className="flex gap-1.5">
            {[
              ["submitted", "To grade"],
              ["graded", "Graded"],
              ["all", "All"],
            ].map(([value, label]) => (
              <Button
                key={value}
                size="sm"
                variant={filter === value ? "default" : "outline"}
                onClick={() => setFilter(value)}
                className=" hover:scale-105 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]"
              >
                {label}
              </Button>
            ))}
          </div>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading submissions" />
      ) : error && !data?.length ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="Submissions could not be loaded"
        >
          {null}
        </QueryState>
      ) : !data?.length ? (
        <EmptyState
          title="Nothing to grade"
          description="Give them something."
        />
      ) : (
        <div className="space-y-3">
          {data.map((submission) => (
            <div key={submission.id} className="surface flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{submission.assignment?.title || "Assignment"}</p>
                <p className="text-xs text-muted-foreground">
                  {submission.learner_name} · {formatDateTime(submission.submitted_at)}
                  {submission.is_late ? " · late" : ""}
                </p>
                {submission.note && (
                  <p className="mt-1 rounded bg-secondary/60 px-2 py-1 text-xs text-muted-foreground">{submission.note}</p>
                )}
              </div>
              <StatusBadge status={submission.status} />
              {submission.status === "graded" && (
                <span className="text-sm font-semibold">
                  {submission.grade}/{submission.assignment?.max_marks}
                </span>
              )}
              <Button size="sm" variant="outline" onClick={() => openFile(submission.file_uri)}>
                <Download className="mr-1 h-3.5 w-3.5" /> File
              </Button>
              <Button size="sm" onClick={() => setTarget(submission)}>
                {submission.status === "graded" ? "Re-grade" : "Grade"}
              </Button>
            </div>
          ))}
        </div>
      )}

      {target && (
        <GradeDialog
          open
          submission={target}
          saving={mutation.isPending}
          onOpenChange={(open) => !open && setTarget(null)}
          onSave={(payload) => mutation.mutate(payload)}
        />
      )}
    </div>
  );
}
