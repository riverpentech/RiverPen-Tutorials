"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import Link from "next/link";
import { useState } from "react";
import { toast } from "@/lib/notifications";
import { listCoursesForAdmin, moderateCourse } from "@/files/admin.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import QueryState from "@/components/shared/QueryState";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { COURSE_STATUS_LABELS, formatDate, formatPrice } from "@/lib/format";
import type { ApiRow } from "@/files/api-shapes";


const FILTERS = [
  ["all", "All"],
  ["submitted", "Submitted"],
  ["approved", "Approved"],
  ["published", "Published"],
  ["rejected", "Rejected"],
];

export default function AdminCoursesClient({ initialData }: { initialData: ApiRow[] }) {
  const [filter, setFilter] = useState("submitted");
  const { data, isLoading, error, refetch } = useClientQuery(listCoursesForAdmin, ["admin-courses", filter], { status: filter }, { initialData: filter === "submitted" ? initialData : undefined });
  const moderate = moderateCourse;
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null);
  const [note, setNote] = useState("");

  const mutation = useMutation({
    mutationFn: (payload) => moderate({ data: payload }),
    onSuccess: () => {
      toast.success("Course updated and the instructor notified.");
      setDialog(null);
      setNote("");
      queryClient.invalidateQueries({ queryKey: ["admin-courses"] });
      queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
    },
    onError: (error) => toast.error(error?.message || "That moderation action failed."),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Course moderation"
        description="Review courses under Submitted. Approve a course first, then select Approved and choose Publish. Learners can access it once its status is Published."
        actions={
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map(([value, label]) => (
              <Button key={value} size="sm" variant={filter === value ? "default" : "outline"} onClick={() => setFilter(value)} className=" rounded-md">
                {label}
              </Button>
            ))}
          </div>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading courses" />
      ) : error && !data?.length ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="Courses could not be loaded"
        >
          {null}
        </QueryState>
      ) : !data?.length ? (
        <EmptyState title="Nothing here" description="No courses match this filter." />
      ) : (
        <div className="space-y-3">
          {data.map((course) => (
            <div key={course.id} className="surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-heading text-sm font-bold">{course.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {course.instructor_name} · {course.category_name || "Uncategorised"} · {formatPrice(course.price, course.currency)} ·{" "}
                    {course.lesson_count || 0} lessons · updated {formatDate(course.updated_date)}
                  </p>
                </div>
                <StatusBadge status={course.status} label={COURSE_STATUS_LABELS[course.status]} />
              </div>

              {course.short_description && <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{course.short_description}</p>}

              <div className="mt-3 flex flex-wrap gap-2 border-t border-border/70 pt-3">
                {["submitted", "under_review"].includes(course.status) && (
                  <>
                    <Button size="sm" onClick={() => mutation.mutate({ courseId: course.id, decision: "approved" })}>Approve</Button>
                    <Button size="sm" variant="outline" onClick={() => setDialog(course)}>Reject</Button>
                  </>
                )}
                {course.status === "approved" && (
                  <Button size="sm" onClick={() => mutation.mutate({ courseId: course.id, decision: "published" })}>Publish</Button>
                )}
                {course.status === "published" && (
                  <>
                    <Button asChild size="sm" variant="outline">
                      <Link href={`/courses/${encodeURIComponent(course.slug)}`}>View public page</Link>
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => mutation.mutate({ courseId: course.id, decision: "suspended" })}>
                      Suspend
                    </Button>
                  </>
                )}
                {["suspended", "rejected"].includes(course.status) && (
                  <Button size="sm" variant="outline" onClick={() => mutation.mutate({ courseId: course.id, decision: "approved" })}>
                    Re-approve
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
              <DialogTitle className="text-base">Reject “{dialog.title}”</DialogTitle>
            </DialogHeader>
            <Textarea rows={4} value={note} onChange={(event) => setNote(event.target.value)} placeholder="What must the instructor change?" />
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button
                disabled={note.trim().length < 3 || mutation.isPending}
                onClick={() => mutation.mutate({ courseId: dialog.id, decision: "rejected", note })}
              >
                Reject course
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
