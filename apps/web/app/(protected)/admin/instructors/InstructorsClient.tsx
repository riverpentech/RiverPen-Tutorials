"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { FileCheck2 } from "lucide-react";
import { toast } from "@/lib/notifications";
import {
  listInstructorApplications,
  reviewInstructorApplication,
} from "@/files/instructor.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import QueryState from "@/components/shared/QueryState";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate } from "@/lib/format";


export default function InstructorsClient({ initialData }: { initialData: import("@/files/api-shapes").ApiRow[] }) {
  const { data, isLoading, error, refetch } = useClientQuery(listInstructorApplications, ["instructor-applications"], {}, { initialData });
  const review = reviewInstructorApplication;
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null);
  const [note, setNote] = useState("");

  const mutation = useMutation({
    mutationFn: (payload) => review({ data: payload }),
    onSuccess: () => {
      toast.success("Application updated.");
      setDialog(null);
      setNote("");
      queryClient.invalidateQueries({ queryKey: ["instructor-applications"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (error) => toast.error(error?.message || "The application could not be updated."),
  });

  const openDocuments = async (uri) => {
    try {
      window.open(`/api/backend/files/private/${encodeURIComponent(uri)}`, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("That document could not be opened.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Instructor verification"
        description="Applications appear here in the order they were submitted. Approval grants instructor privileges immediately."
      />

      {isLoading ? (
        <LoadingBlock label="Loading applications" />
      ) : error && !data?.length ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="Applications could not be loaded"
        >
          {null}
        </QueryState>
      ) : !data?.length ? (
        <EmptyState title="No applications" description="Learner applications to teach will appear here." />
      ) : (
        <div className="space-y-3">
          {data.map((application) => (
            <div key={application.id} className="surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-heading text-base font-bold">{application.full_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {application.expertise} · {application.experience_years || 0} years · {application.email}
                  </p>
                </div>
                <StatusBadge status={application.status} />
              </div>
              <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{application.bio}</p>
              <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                {application.qualifications && <p><span className="font-semibold text-foreground">Qualifications:</span> {application.qualifications}</p>}
                {application.certifications && <p><span className="font-semibold text-foreground">Certifications:</span> {application.certifications}</p>}
                <p>Submitted {formatDate(application.submitted_at)}</p>
                <p>{application.phone}</p>
              </div>
              {application.document_uris?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {application.document_uris.map((uri, index) => (
                    <Button key={uri} size="sm" variant="outline" onClick={() => openDocuments(uri)}>
                      <FileCheck2 className="mr-1 h-3.5 w-3.5" /> Document {index + 1}
                    </Button>
                  ))}
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border/70 pt-4">
                <Button size="sm" onClick={() => mutation.mutate({ applicationId: application.id, decision: "approved" })} className=" hover:scale-95 group rounded-md">
                  Approve
                </Button>
                <Button size="sm" variant="outline" onClick={() => mutation.mutate({ applicationId: application.id, decision: "under_review" })} className=" hover:scale-95 group rounded-md">
                  Mark under review
                </Button>
                <Button size="sm" variant="outline" onClick={() => setDialog(application)}>
                  Reject
                </Button>
                {application.status === "approved" && (
                  <Button size="sm" variant="outline" onClick={() => mutation.mutate({ applicationId: application.id, decision: "suspended" })}>
                    Suspend instructor
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {dialog && (
        <Dialog open onOpenChange={() => setDialog(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="text-base">Reject application</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              Explain what needs to change. The applicant sees this note and can resubmit.
            </p>
            <Textarea rows={4} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Reason for rejection" />
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                disabled={note.trim().length < 3 || mutation.isPending}
                onClick={() => mutation.mutate({ applicationId: dialog.id, decision: "rejected", note })}
              >
                Reject application
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
