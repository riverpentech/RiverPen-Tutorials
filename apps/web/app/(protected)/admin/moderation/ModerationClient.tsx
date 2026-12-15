"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { toast } from "@/lib/notifications";
import {
  getModerationQueue,
  moderateDiscussion,
  moderateReview,
  resolveReport,
} from "@/files/admin.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import QueryState from "@/components/shared/QueryState";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

export default function ModerationClient({ initialData }: { initialData: Awaited<ReturnType<typeof getModerationQueue>> }) {
  const { data, isLoading, error, refetch } = useClientQuery(getModerationQueue, ["moderation-queue"], {}, { initialData });
  const resolve = resolveReport;
  const reviewModerate = moderateReview;
  const discussModerate = moderateDiscussion;
  const queryClient = useQueryClient();

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["moderation-queue"] });
    queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
  };

  const reportMutation = useMutation({
    mutationFn: (payload) => resolve({ data: payload }),
    onSuccess: () => { toast.success("Report closed."); refresh(); },
    onError: (error) => toast.error(error?.message || "The report could not be closed."),
  });

  const reviewMutation = useMutation({
    mutationFn: (payload) => reviewModerate({ data: payload }),
    onSuccess: () => { toast.success("Review updated."); refresh(); },
    onError: (error) => toast.error(error?.message || "The review could not be updated."),
  });

  const postMutation = useMutation({
    mutationFn: (payload) => discussModerate({ data: payload }),
    onSuccess: () => { toast.success("Post updated."); refresh(); },
    onError: (error) => toast.error(error?.message || "The post could not be updated."),
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title="Moderation"
        description="Reports raised by learners, plus content automatically flagged when a report was filed."
      />

      {isLoading ? (
        <LoadingBlock label="Loading the moderation queue" />
      ) : error && !data ? (
        <QueryState
          isEmpty
          error={error}
          onRetry={() => void refetch().catch(() => undefined)}
          errorTitle="The moderation queue could not be loaded"
        >
          {null}
        </QueryState>
      ) : (
        <>
          <section>
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">Open reports</h2>
            <div className="mt-3 space-y-2">
              {!data?.reports?.length ? (
                <EmptyState title="No open reports" description="Reported content will appear here." />
              ) : (
                data.reports.map((report) => (
                  <div key={report.id} className="surface flex flex-wrap items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold capitalize">{report.content_type} reported</p>
                      <p className="text-xs text-muted-foreground">
                        {report.reason} · {formatDateTime(report.created_date)}
                      </p>
                      {report.details && <p className="mt-1 text-sm text-muted-foreground">{report.details}</p>}
                    </div>
                    <Button size="sm" variant="outline" onClick={() => reportMutation.mutate({ reportId: report.id, status: "resolved" })}>
                      Resolve
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => reportMutation.mutate({ reportId: report.id, status: "dismissed" })}>
                      Dismiss
                    </Button>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">Flagged reviews</h2>
            <div className="mt-3 space-y-2">
              {!data?.reviews?.length ? (
                <EmptyState title="No flagged reviews" />
              ) : (
                data.reviews.map((review) => (
                  <div key={review.id} className="surface p-4">
                    <p className="text-sm font-semibold">
                      {review.learner_name} rated {review.course_title} {review.rating}/5
                    </p>
                    {review.body && <p className="mt-1 text-sm text-muted-foreground">{review.body}</p>}
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => reviewMutation.mutate({ reviewId: review.id, status: "published" })}>
                        Publish
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => reviewMutation.mutate({ reviewId: review.id, status: "hidden" })}>
                        Hide
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">Flagged discussion posts</h2>
            <div className="mt-3 space-y-2">
              {!data?.posts?.length ? (
                <EmptyState title="No flagged posts" />
              ) : (
                data.posts.map((post) => (
                  <div key={post.id} className="surface p-4">
                    <p className="text-sm font-semibold">{post.author_name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{post.body}</p>
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => postMutation.mutate({ postId: post.id, status: "visible" })}>
                        Restore
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => postMutation.mutate({ postId: post.id, status: "hidden" })}>
                        Hide
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
