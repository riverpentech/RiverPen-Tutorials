"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    ListChecks,
    Lock,
    Menu,
    NotebookPen,
    X,
} from "lucide-react";
import { toast } from "@/lib/notifications";
import { getLearningSession, saveLessonPosition, setLessonCompletion } from "@/files/learning.functions";
import CourseOutline from "@/components/CourseOutline";
import LessonBody from "@/components/LessonBody";
import ReviewDialog from "@/components/dashboard/ReviewDialog";
import LessonResources from "@/components/LessonResources";
import LessonDiscussion from "@/components/LessonDiscussion";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import QueryState from "@/components/shared/QueryState";
import { Button } from "@/components/ui/button";

export default function CoursePlayer({ courseId, lessonId }) {
    const queryClient = useQueryClient();
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [reviewPromptOpen, setReviewPromptOpen] = useState(false);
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
                if (!data?.hasReviewed) setReviewPromptOpen(true);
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
    const courseSlug = course?.slug ? String(course.slug) : null;
    const overviewHref = courseSlug ? `/courses/${encodeURIComponent(courseSlug)}` : "/my-courses";

    const lessonRefId = lesson?.refId ?? lesson?.ref_id ?? null;
    const linkedAssessment =
        lesson?.type === "quiz" && lessonRefId
            ? (data.assessments ?? []).find((item) => item.id === lessonRefId) ?? null
            : null;
    const linkedAssignment =
        lesson?.type === "assignment" && lessonRefId
            ? (data.assignments ?? []).find((item) => item.id === lessonRefId) ?? null
            : null;

    const outline = (
        <CourseOutline
            courseId={courseId}
            sections={sections}
            progress={progress}
            activeLessonId={lesson?.id}
            onNavigate={() => setSidebarOpen(false)}
        />
    );

    return (
        <div className="-mx-4 -mt-6 sm:-mx-6 lg:-mt-8">
            {/* Course bar */}
            <div className="sticky top-14 z-20 border-b border-border/70 bg-background/90 backdrop-blur">
                <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
                    <Link
                        href={overviewHref}
                        className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Course overview</span>
                    </Link>
                    <span className="hidden h-4 w-px bg-border sm:block" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold leading-tight">{course.title}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                            {course.instructor_name} · {progress.percent}% complete
                        </p>
                    </div>
                    {enrolment?.status === "completed" && (
                        <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-semibold text-success sm:inline-flex">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(true)}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
                        aria-label="Open course outline"
                    >
                        <Menu className="h-4 w-4" />
                    </button>
                </div>
            </div>

            <div className="flex">
                {/* Desktop sidebar */}
                <aside className="sticky top-[109px] hidden h-[calc(100vh-109px)] w-[300px] shrink-0 border-r border-border/70 bg-surface/50 lg:block">
                    <div className="h-full">{outline}</div>
                </aside>

                {/* Mobile drawer */}
                {sidebarOpen && (
                    <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Course outline">
                        <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
                        <div className="absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] flex-col border-r border-border/70 bg-background shadow-xl">
                            <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
                                <p className="text-sm font-bold">Course outline</p>
                                <button
                                    type="button"
                                    onClick={() => setSidebarOpen(false)}
                                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                    aria-label="Close course outline"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                            <div className="min-h-0 flex-1">{outline}</div>
                        </div>
                    </div>
                )}

                {/* Lesson content */}
                <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10">
                    <div className="mx-auto max-w-3xl space-y-5">
                        {preview && (
                            <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-warning">
                                <Lock className="h-4 w-4" /> Instructor preview — progress is not recorded in preview mode.
                            </div>
                        )}

                        <article className="surface p-5 sm:p-8">
                            <p className="eyebrow">
                                {lesson
                                    ? `Lesson ${lesson.position + 1} · ${lesson.type}`
                                    : "Course overview"}
                            </p>
                            <h1 className="mt-1.5 text-xl font-bold leading-tight sm:text-2xl">
                                {lesson?.title || course.title}
                            </h1>
                            {lesson?.duration ? (
                                <p className="mt-1 text-xs text-muted-foreground">{lesson.duration} min</p>
                            ) : null}

                            <div className="mt-6">
                                <LessonBody
                                    lesson={lesson}
                                    assessment={linkedAssessment}
                                    assignment={linkedAssignment}
                                    onPosition={
                                        preview || !lesson
                                            ? null
                                            : (seconds) =>
                                                position.mutate({ courseId, lessonId: lesson.id, position: seconds, seconds })
                                    }
                                />
                            </div>

                            {!preview && lesson && (
                                <div className="mt-8 border-t border-border/70 pt-5">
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
                                        {completionFeedback?.lessonId === lesson.id
                                            ? completionFeedback.message
                                            : lesson.completed
                                              ? "This lesson is complete."
                                              : "Mark this lesson complete when you’re ready."}
                                    </p>
                                </div>
                            )}
                        </article>

                        {lesson && <LessonResources resources={lesson.resources} />}

                        {!preview && lesson && <LessonDiscussion courseId={courseId} lessonId={lesson.id} />}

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
                    </div>
                </main>
            </div>

            <ReviewDialog
                courseId={courseId}
                courseTitle={course.title}
                open={reviewPromptOpen}
                onOpenChange={setReviewPromptOpen}
                onSubmitted={() => {
                    queryClient.invalidateQueries({ queryKey: ["learning", courseId] });
                    queryClient.invalidateQueries({ queryKey: ["my-enrolments"] });
                }}
            />
        </div>
    );
}
