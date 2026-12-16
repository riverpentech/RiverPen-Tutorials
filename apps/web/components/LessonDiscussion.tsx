"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { MessageSquare } from "lucide-react";
import { toast } from "@/lib/notifications";
import { createDiscussionPost, listDiscussion } from "@/files/engagement.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDateTime } from "@/lib/format";
import Skeleton from "@/components/shared/Skeleton";

export default function LessonDiscussion({ courseId, lessonId }) {
    const [body, setBody] = useState("");
    const [replyTo, setReplyTo] = useState(null);
    const [replyBody, setReplyBody] = useState("");
    const { data, isLoading, error, refetch } = useClientQuery(listDiscussion, ["discussion", courseId, lessonId], { courseId, lessonId });
    const create = createDiscussionPost;
    const queryClient = useQueryClient();

    const mutation = useMutation({
        mutationFn: (payload) => create({ data: payload }),
        onSuccess: () => {
            setBody("");
            setReplyBody("");
            setReplyTo(null);
            queryClient.invalidateQueries({ queryKey: ["discussion", courseId, lessonId] });
        },
        onError: (error) => toast.error(error?.message || "Your post could not be saved."),
    });

    return (
        <div className="surface p-5">
            <p className="flex items-center gap-2 font-heading text-sm font-bold">
                <MessageSquare className="h-4 w-4 text-primary" /> Questions on this lesson
            </p>

            <div className="mt-4">
                <Textarea
                    rows={3}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    placeholder="Ask the instructor or your classmates a question…"
                />
                <div className="mt-2 flex justify-end">
                    <Button
                        size="sm"
                        disabled={body.trim().length < 2 || mutation.isPending}
                        onClick={() => mutation.mutate({ courseId, lessonId, body })}
                    >
                        {mutation.isPending ? "Posting…" : "Post question"}
                    </Button>
                </div>
            </div>

            <div className="mt-6 space-y-4">
                {error && !data?.length ? (
                    <p className="text-sm text-muted-foreground" role="alert">
                        The discussion could not be loaded.{" "}
                        <button
                            type="button"
                            onClick={() => void refetch().catch(() => undefined)}
                            className="font-semibold text-primary hover:underline"
                        >
                            Try again
                        </button>
                    </p>
                ) : isLoading ? (
                    <div className="space-y-3" role="status">
                        <span className="sr-only">Loading discussion</span>
                        {[0, 1].map((row) => (
                            <div key={row} className="space-y-2 border-t border-border/70 pt-4">
                                <Skeleton className="h-3 w-32" />
                                <Skeleton className="h-4 w-full" />
                                <Skeleton className="h-4 w-2/3" />
                            </div>
                        ))}
                    </div>
                ) : !data?.length ? (
                    <p className="text-sm text-muted-foreground">No questions yet — yours would be the first.</p>
                ) : (
                    data.map((thread) => (
                        <div key={thread.id} className="border-t border-border/70 pt-4">
                            <p className="text-xs font-semibold">
                                {thread.author_name}
                                <span className="ml-2 rounded-full bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                                    {thread.author_role}
                                </span>
                            </p>
                            <p className="mt-1 text-sm leading-relaxed">{thread.body}</p>
                            <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(thread.created_date)}</p>

                            {thread.replies?.length > 0 && (
                                <div className="mt-3 space-y-3 border-l-2 border-border pl-4">
                                    {thread.replies.map((reply) => (
                                        <div key={reply.id}>
                                            <p className="text-xs font-semibold">
                                                {reply.author_name}
                                                <span className="ml-2 rounded-full bg-muted px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                                                    {reply.author_role}
                                                </span>
                                            </p>
                                            <p className="mt-1 text-sm leading-relaxed">{reply.body}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {replyTo === thread.id ? (
                                <div className="mt-3">
                                    <Textarea rows={2} value={replyBody} onChange={(e) => setReplyBody(e.target.value)} placeholder="Write a reply…" />
                                    <div className="mt-2 flex justify-end gap-2">
                                        <Button size="sm" variant="ghost" onClick={() => setReplyTo(null)}>Cancel</Button>
                                        <Button
                                            size="sm"
                                            disabled={replyBody.trim().length < 2 || mutation.isPending}
                                            onClick={() =>
                                                mutation.mutate({ courseId, lessonId, parentId: thread.id, body: replyBody })
                                            }
                                        >
                                            Reply
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setReplyTo(thread.id)}
                                    className="mt-2 text-xs font-semibold text-primary hover:underline"
                                >
                                    Reply
                                </button>
                            )}
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}