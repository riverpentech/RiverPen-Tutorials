"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, ListChecks, Lock, NotebookPen } from "lucide-react";
import { toast } from "@/lib/notifications";
import { getLearningSession, saveLessonPosition, setLessonCompletion } from "@/files/learning.functions";
import CourseOutline from "@/components/CourseOutline";
import LessonBody from "@/components/LessonBody";
import LessonResources from "@/components/LessonResources";
import LessonDiscussion from "@/components/LessonDiscussion";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import QueryState from "@/components/shared/QueryState";
import { Button } from "@/components/ui/button";
import { useState } from "react";

export default function CoursePlayer({ courseId, lessonId }) {
    const queryClient = useQueryClient();
    const router = useRouter();
    const [completionFeedback, setCompletionFeedback] = useState<{ lessonId: string; message: string; error: boolean } | null>(null);
    const { data, isLoading, error, refetch } = useClientQuery(getLearningSession, ["learning", courseId, lessonId || "start"], {
        courseId,
        ...(lessonId ? { lessonId } : {}),
    });

    const complete = setLessonCompletion;
    const savePosition = saveLessonPosition;

    const completion = useMutation({
        mutationFn: (payload) => complete({ data: payload }),
        onSuccess: (result, payload) => {
            const message = result.finished ? "Course complete — well done." : payload.completed ? "Lesson marked complete." : "Lesson marked as not complete.";
            setCompletionFeedback({ lessonId: payload.lessonId, message, error: false });
            if (result.finished) {
                toast.success("Course complete — well done!", {
                    description: "Every lesson is finished. Your certificate of completion is on your dashboard.",
                    duration: 6000,
                });
            } else if (payload.completed && data?.nextLessonId) {
                const nextLessonId = data.nextLessonId;
                toast.success(message, {
                    duration: 6000,
                    action: {
                        label: "Next lesson",
                        onClick: () => router.push(`/learn/${encodeURIComponent(courseId)}/${encodeURIComponent(nextLessonId)}`),
                    },
                });
            } else {
                toast.success(message);
            }
            queryClient.invalidateQueries({ queryKey: ["learning", courseId] });
            queryClient.invalidateQueries({ queryKey: ["learner-dashboard"] });
            queryClient.invalidateQueries({ queryKey: ["my-enrolments"] });
        },
        onError: (error, payload) => {
            const message = error?.message || "Progress could not be saved.";
            setCompletionFeedback({ lessonId: payload.lessonId, message, error: true });
            toast.error(message);
        },
    });

    const position = useMutation({
        mutationFn: (payload) => savePosition({ data: payload }),
    });

    if (isLoading) return <LoadingBlock label="Opening your course" />;
    if (!data) {
        return (
            <QueryState
                isEmpty
                error={error}
                onRetry={() => void refetch().catch(() => undefined)}
                errorTitle="This course could not be opened"
                errorDescription="The learning service did not return your course session. Check your connection and try again."
                empty={
                    <EmptyState
                        title="Course unavailable"
                        description="This course could not be found, or you do not have access to it yet."
                        action={
                            <Button asChild variant="outline">
                                <Link href="/my-courses">Back to my courses</Link>
                            </Button>
                        }
                    />
                }
            >
                {null}
            </QueryState>
        );
    }

    const { course, lesson, sections, progress, enrolment, preview } = data;

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <Link href="/my-courses" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
                        <ArrowLeft className="h-3.5 w-3.5" /> My courses
                    </Link>
                    <h1 className="mt-1.5 text-[22px] font-bold leading-tight">{course.title}</h1>
                    <p className="text-xs text-muted-foreground">Taught by {course.instructor_name}</p>
                </div>
                <div className="flex items-center gap-2">
                    {enrolment?.status === "completed" && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-semibold text-success">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                        </span>
                    )}
                </div>
            </div>

            {preview && (
                <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
                    <Lock className="h-4 w-4" /> Instructor preview — progress is not recorded in preview mode.
                </div>
            )}

            <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
                <div className="min-w-0 space-y-5">
                    <div className="surface p-5">
                        <p className="eyebrow">
                            {lesson ? `Lesson ${lesson.position + 1} · ${lesson.type}` : "Lesson"}
                        </p>
                        <h2 className="mt-1.5 text-lg font-bold">{lesson?.title || course.title}</h2>
                        <div className="mt-4">
                            <LessonBody
                                lesson={lesson}
                                onPosition={
                                    preview || !lesson
                                        ? null
                                        : (seconds) =>
                                            position.mutate({ courseId, lessonId: lesson.id, position: seconds, seconds })
                                }
                            />
                        </div>

                        {!preview && lesson && (
                            <div className="mt-6 border-t border-border/70 pt-4">
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex gap-2">
                                    {data.previousLessonId && (
                                        <Button asChild size="sm" variant="outline">
                                            <Link href={`/learn/${encodeURIComponent(courseId)}/${encodeURIComponent(data.previousLessonId)}`}>
                                                <ArrowLeft className="mr-1 h-3.5 w-3.5" /> Previous
                                            </Link>
                                        </Button>
                                    )}
                                    {data.nextLessonId && (
                                        <Button asChild size="sm" variant="outline">
                                            <Link href={`/learn/${encodeURIComponent(courseId)}/${encodeURIComponent(data.nextLessonId)}`}>
                                                Next <ArrowRight className="ml-1 h-3.5 w-3.5" />
                                            </Link>
                                        </Button>
                                    )}
                                </div>
                                <Button
                                    size="sm"
                                    variant={lesson.completed ? "outline" : "default"}
                                    disabled={completion.isPending}
                                    onClick={() =>
                                        completion.mutate({ courseId, lessonId: lesson.id, completed: !lesson.completed })
                                    }
                                >
                                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                    {completion.isPending ? "Saving progress…" : lesson.completed ? "Mark as not complete" : "Mark lesson complete"}
                                </Button>
                              </div>
                              <p className={`mt-3 text-sm ${completionFeedback?.lessonId === lesson.id && completionFeedback.error ? "text-danger" : "text-muted-foreground"}`} role="status" aria-live="polite">
                                  {completionFeedback?.lessonId === lesson.id ? completionFeedback.message : lesson.completed ? "This lesson is complete." : "Mark this lesson complete when you’re ready."}
                              </p>
                            </div>
                        )}
                    </div>

                    {lesson && <LessonResources resources={lesson.resources} />}

                    {!preview && lesson && <LessonDiscussion courseId={courseId} lessonId={lesson.id} />}
                </div>

                <aside className="space-y-4">
                    <CourseOutline
                        courseId={courseId}
                        sections={sections}
                        progress={progress}
                        activeLessonId={lesson?.id}
                    />

                    {(data.assessments?.length > 0 || data.assignments?.length > 0) && (
                        <div className="surface p-4">
                            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Assessment</p>
                            <div className="mt-3 space-y-2">
                                {data.assessments.map((assessment) => (
                                    <Link
                                        key={assessment.id}
                                        href={`/assessments/${encodeURIComponent(assessment.id)}`}
                                        className="flex items-center gap-2 rounded-lg border border-border/70 px-3 py-2 text-sm hover:border-primary/40"
                                    >
                                        <ListChecks className="h-4 w-4 text-primary" />
                                        <span className="flex-1 truncate">{assessment.title}</span>
                                        <span className="text-[10px] uppercase text-muted-foreground">{assessment.type}</span>
                                    </Link>
                                ))}
                                {data.assignments.map((assignment) => (
                                    <Link
                                        key={assignment.id}
                                        href="/assignments"
                                        className="flex items-center gap-2 rounded-lg border border-border/70 px-3 py-2 text-sm hover:border-primary/40"
                                    >
                                        <NotebookPen className="h-4 w-4 text-primary" />
                                        <span className="flex-1 truncate">{assignment.title}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </aside>
            </div>
        </div>
    );
}