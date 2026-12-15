"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "@/lib/notifications";

import {
  useMutation,
  useQueryClient,
  useClientQuery,
} from "@/lib/client-data-hooks";
import {
  archiveCourse,
  deleteCourse,
  getCourseForEditor,
  publishCourse,
  submitCourseForReview,
  updateCourseDetails,
} from "@/files/course-editor.functions";
import { listCategories } from "@/files/catalog.functions";
import CourseEditorShell from "@/components/CourseEditorShell";
import CourseDetailsForm from "@/components/CourseDetailsForm";
import ConfirmActionDialog from "@/components/shared/ConfirmActionDialog";
import EmptyState from "@/components/shared/EmptyState";
import LoadingBlock from "@/components/shared/LoadingBlock";
import QueryState from "@/components/shared/QueryState";
import { Button } from "@/components/ui/button";

export default function CourseDetailsPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [confirmAction, setConfirmAction] = useState<"archive" | "delete" | null>(
    null,
  );

  const { data, isLoading, error, refetch } = useClientQuery(
    getCourseForEditor,
    ["course-editor", courseId],
    { courseId },
  );
  const { data: categories = [] } = useClientQuery(
    listCategories,
    ["categories"],
    {},
  );

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["course-editor", courseId] });
    queryClient.invalidateQueries({ queryKey: ["instructor-courses"] });
  };

  const save = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      updateCourseDetails({ data: { courseId, ...payload } }),
    onSuccess: () => {
      toast.success("Course details saved.");
      refresh();
    },
    onError: (error: Error) =>
      toast.error(error?.message || "Changes could not be saved."),
  });

  const transition = useMutation({
    mutationFn: async (action: "submit" | "publish" | "archive" | "delete") => {
      if (action === "submit") return submitCourseForReview({ data: { courseId } });
      if (action === "publish") return publishCourse({ data: { courseId } });
      if (action === "archive") return archiveCourse({ data: { courseId } });
      if (action === "delete") return deleteCourse({ data: { courseId } });
      return null;
    },
    onSuccess: (_, action) => {
      setConfirmAction(null);
      if (action === "delete") {
        toast.success("Draft deleted.");
        queryClient.invalidateQueries({ queryKey: ["instructor-courses"] });
        router.push("/instructor/courses");
        return;
      }
      const messages: Record<string, string> = {
        submit: "Course submitted for review.",
        publish: "Course is now live!",
        archive: "Course archived.",
      };
      toast.success(messages[action] || "Course updated.");
      refresh();
    },
    onError: (error: Error) => {
      setConfirmAction(null);
      toast.error(error?.message || "That action could not be completed.");
    },
  });

  if (isLoading) {
    return <LoadingBlock label="Loading the course" />;
  }
  if (!data) {
    return (
      <QueryState
        isEmpty
        error={error}
        onRetry={() => void refetch().catch(() => undefined)}
        errorTitle="This course could not be loaded"
        empty={
          <EmptyState
            title="Course unavailable"
            description="This course could not be found, or it is no longer editable."
          />
        }
      >
        {null}
      </QueryState>
    );
  }

  const { course } = data;
  // Normalize status to lowercase so both "DRAFT" and "draft" match cleanly
  const status = String(course.status ?? "draft").toLowerCase();
  const canEdit = !["suspended", "archived"].includes(status);

  return (
    <CourseEditorShell course={{ ...course, status }} active="details">
      {/* Workflow & Lifecycle Toolbar */}
      <div className="surface flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
        <div className="flex items-center gap-2.5 text-xs">
          {status === "submitted" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-blue/30 bg-brand-blue/10 px-3 py-1 font-semibold text-brand-blue-soft">
              <Clock className="size-3.5" />
              Waiting for administrator review
            </span>
          ) : status === "published" ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-3 py-1 font-semibold text-success">
              <CheckCircle2 className="size-3.5" />
              Live in public catalogue
            </span>
          ) : (
            <span className="text-muted-foreground">
              Ready to go live? Add your curriculum lessons, then submit for review.
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["draft", "rejected"].includes(status) && (
            <Button
              type="button"
              size="sm"
              onClick={() => transition.mutate("submit")}
              disabled={transition.isPending || save.isPending}
              className="rounded-md bg-brand-blue text-primary-foreground glow-blue hover:bg-brand-blue-soft"
            >
              {transition.isPending ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Send className="mr-1.5 size-3.5" />
              )}
              Submit for review
            </Button>
          )}

          {status === "approved" && (
            <Button
              type="button"
              size="sm"
              onClick={() => transition.mutate("publish")}
              disabled={transition.isPending}
              className="rounded-md bg-success text-primary-foreground hover:bg-success/90"
            >
              {transition.isPending ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <UploadCloud className="mr-1.5 size-3.5" />
              )}
              Publish course
            </Button>
          )}

          {["published", "approved"].includes(status) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setConfirmAction("archive")}
              disabled={transition.isPending}
            >
              <Archive className="mr-1.5 size-3.5" /> Archive
            </Button>
          )}

          {status === "draft" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setConfirmAction("delete")}
              disabled={transition.isPending}
            >
              <Trash2 className="mr-1.5 size-3.5" /> Delete draft
            </Button>
          )}
        </div>
      </div>

      {!canEdit && (
        <div className="flex items-center gap-2.5 rounded-xl border border-brand-amber/35 bg-brand-amber/10 p-3.5 text-sm">
          <AlertTriangle className="size-4 shrink-0 text-brand-amber" />
          <span className="text-muted-foreground">
            This course is currently <strong className="text-foreground">{status}</strong> and cannot be edited.
          </span>
        </div>
      )}

      <CourseDetailsForm
        key={`${course.id}-${course.updated_date ?? course.updatedAt ?? ""}`}
        initial={course}
        categories={categories}
        disabled={!canEdit}
        onSubmit={(payload) => canEdit && save.mutate(payload)}
        submitting={save.isPending}
      />

      <ConfirmActionDialog
        open={Boolean(confirmAction)}
        title={confirmAction === "delete" ? "Delete this draft?" : "Archive this course?"}
        description={
          confirmAction === "delete"
            ? "The draft and its curriculum will be permanently removed. This action cannot be undone."
            : "The course will be removed from the public catalogue and learners will lose access. You can unarchive it later by publishing again."
        }
        confirmLabel={confirmAction === "delete" ? "Delete" : "Archive"}
        pending={transition.isPending}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) transition.mutate(confirmAction);
        }}
      />
    </CourseEditorShell>
  );
}