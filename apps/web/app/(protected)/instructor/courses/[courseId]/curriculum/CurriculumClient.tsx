"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "@/lib/notifications";
import {
    deleteLesson,
    deleteSection,
    getCourseForEditor,
    reorderLessons,
    reorderSections,
    saveLesson,
    saveSection,
} from "@/files/course-editor.functions";
import CourseEditorShell from "@/components/CourseEditorShell";
import LessonDialog from "@/components/LessonDialog";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import QueryState from "@/components/shared/QueryState";
import { Button } from "@/components/ui/button";
import ConfirmActionDialog from "@/components/shared/ConfirmActionDialog";
import { Input } from "@/components/ui/input";

export default function CurriculumClient({ courseId, initialData }: { courseId: string; initialData: import("@/files/api-shapes").ApiRow }) {
    const queryClient = useQueryClient();
    const { data, isLoading, error, refetch } = useClientQuery(getCourseForEditor, ["course-editor", courseId], { courseId }, { initialData });
    const [sectionTitle, setSectionTitle] = useState("");
    const [openSections, setOpenSections] = useState({});
    const [lessonDialog, setLessonDialog] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const addSection = (saveSection);
    const removeSection = (deleteSection);
    const addLesson = (saveLesson);
    const removeLesson = (deleteLesson);

    const refresh = () => {
        queryClient.invalidateQueries({ queryKey: ["course-editor", courseId] });
        queryClient.invalidateQueries({ queryKey: ["instructor-courses"] });
    };

    const sectionMutation = useMutation({
        mutationFn: (payload) => addSection({ data: { courseId, ...payload } }),
        onSuccess: () => {
            setSectionTitle("");
            toast.success("Section added.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The section could not be saved."),
    });

    const sectionDelete = useMutation({
        mutationFn: (sectionId) => removeSection({ data: { courseId, sectionId } }),
        onSuccess: () => {
            setDeleteTarget(null);
            toast.success("Section removed.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The section could not be removed."),
    });

    const lessonMutation = useMutation({
        mutationFn: (payload) => addLesson({ data: { courseId, ...payload } }),
        onSuccess: () => {
            setLessonDialog(null);
            toast.success("Lesson saved.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The lesson could not be saved."),
    });

    const lessonDelete = useMutation({
        mutationFn: (lessonId) => removeLesson({ data: { courseId, lessonId } }),
        onSuccess: () => {
            setDeleteTarget(null);
            toast.success("Lesson removed.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The lesson could not be removed."),
    });

    const reorderMutation = useMutation({
        mutationFn: (input) => input.kind === "section"
            ? reorderSections({ data: { courseId, ids: input.ids } })
            : reorderLessons({ data: { courseId, sectionId: input.sectionId, ids: input.ids } }),
        onSuccess: refresh,
        onError: (error) => toast.error(error?.message || "The curriculum order could not be saved."),
    });

    const movedIds = (items, index, direction) => {
        const target = index + direction;
        if (target < 0 || target >= items.length) return null;
        const next = [...items];
        [next[index], next[target]] = [next[target], next[index]];
        return next.map((item) => item.id);
    };

    if (isLoading) return <LoadingBlock label="Loading the curriculum" />;
    if (!data) {
        return (
            <QueryState
                isEmpty
                error={error}
                onRetry={() => void refetch().catch(() => undefined)}
                errorTitle="The curriculum could not be loaded"
                empty={
                    <EmptyState
                        title="Curriculum unavailable"
                        description="This course's curriculum could not be found."
                    />
                }
            >
                {null}
            </QueryState>
        );
    }

    return (
        <CourseEditorShell course={data.course} active="curriculum">
            <div className="space-y-4">
                <div className="surface flex flex-wrap items-end gap-3 p-4">
                    <div className="min-w-[240px] flex-1">
                        <label className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            New section
                        </label>
                        <Input
                            value={sectionTitle}
                            onChange={(event) => setSectionTitle(event.target.value)}
                            placeholder="e.g. Core concepts"
                            className="mt-1.5"
                        />
                    </div>
                    <Button
                        onClick={() => sectionMutation.mutate({ title: sectionTitle, position: data.sections.length })}
                        disabled={sectionTitle.trim().length < 2 || sectionMutation.isPending}
                    >
                        <Plus className="mr-1 h-3.5 w-3.5" /> Add section
                    </Button>
                </div>

                {!data.sections.length ? (
                    <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No sections yet. Add your first section above, then add lessons inside it.
                    </p>
                ) : (
                    data.sections.map((section, index) => {
                        const open = openSections[section.id] ?? true;
                        return (
                            <div key={section.id} className="surface overflow-hidden">
                                <div className="flex items-center gap-2 border-b border-border/70 px-4 py-3">
                                    <button
                                        type="button"
                                        onClick={() => setOpenSections((current) => ({ ...current, [section.id]: !open }))}
                                        className="text-muted-foreground"
                                        aria-label="Toggle section"
                                    >
                                        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                    </button>
                                    <span className="font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                                    <p className="flex-1 text-sm font-semibold">{section.title}</p>
                                    <span className="text-xs text-muted-foreground">{section.lessons.length} lessons</span>
                                    <div className="flex items-center">
                                        <Button size="sm" variant="ghost" aria-label={`Move ${section.title} up`} disabled={index === 0 || reorderMutation.isPending} onClick={() => reorderMutation.mutate({ kind: "section", ids: movedIds(data.sections, index, -1) })}>
                                            <ArrowUp className="h-3.5 w-3.5" />
                                        </Button>
                                        <Button size="sm" variant="ghost" aria-label={`Move ${section.title} down`} disabled={index === data.sections.length - 1 || reorderMutation.isPending} onClick={() => reorderMutation.mutate({ kind: "section", ids: movedIds(data.sections, index, 1) })}>
                                            <ArrowDown className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setDeleteTarget({ kind: "section", id: section.id, title: section.title })}
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>

                                {open && (
                                    <div className="divide-y divide-border/60">
                                        {section.lessons.map((lesson, lessonIndex) => (
                                            <div key={lesson.id} className="flex items-center gap-3 px-4 py-2.5">
                                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                                                    {lesson.type}
                                                </span>
                                                <p className="flex-1 truncate text-sm">{lesson.title}</p>
                                                <span className="text-xs text-muted-foreground">{lesson.duration_minutes ?? lesson.durationMinutes ?? 0} min</span>
                                                <Button size="sm" variant="ghost" aria-label={`Move ${lesson.title} up`} disabled={lessonIndex === 0 || reorderMutation.isPending} onClick={() => reorderMutation.mutate({ kind: "lesson", sectionId: section.id, ids: movedIds(section.lessons, lessonIndex, -1) })}>
                                                    <ArrowUp className="h-3.5 w-3.5" />
                                                </Button>
                                                <Button size="sm" variant="ghost" aria-label={`Move ${lesson.title} down`} disabled={lessonIndex === section.lessons.length - 1 || reorderMutation.isPending} onClick={() => reorderMutation.mutate({ kind: "lesson", sectionId: section.id, ids: movedIds(section.lessons, lessonIndex, 1) })}>
                                                    <ArrowDown className="h-3.5 w-3.5" />
                                                </Button>
                                                <button
                                                    type="button"
                                                    onClick={() => setLessonDialog({ sectionId: section.id, lesson })}
                                                    className="text-muted-foreground hover:text-foreground"
                                                    aria-label="Edit lesson"
                                                >
                                                    <Pencil className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteTarget({ kind: "lesson", id: lesson.id, title: lesson.title })}
                                                    className="text-muted-foreground hover:text-destructive"
                                                    aria-label="Delete lesson"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        ))}
                                        <div className="px-4 py-3">
                                            <Button size="sm" variant="outline" onClick={() => setLessonDialog({ sectionId: section.id })}>
                                                <Plus className="mr-1 h-3.5 w-3.5" /> Add lesson
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {lessonDialog && (
                <LessonDialog
                    open
                    courseId={courseId}
                    lesson={lessonDialog.lesson}
                    saving={lessonMutation.isPending}
                    onOpenChange={(open) => !open && setLessonDialog(null)}
                    onSave={(payload) =>
                        lessonMutation.mutate({
                            ...payload,
                            sectionId: lessonDialog.sectionId,
                            lessonId: lessonDialog.lesson?.id,
                        })
                    }
                />
            )}
            <ConfirmActionDialog
                open={Boolean(deleteTarget)}
                title={`Delete ${deleteTarget?.title ?? "item"}?`}
                description={deleteTarget?.kind === "section"
                    ? "This also deletes every lesson in the section. This action cannot be undone."
                    : "This removes the lesson and its progress references. This action cannot be undone."}
                pending={sectionDelete.isPending || lessonDelete.isPending}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (deleteTarget?.kind === "section") sectionDelete.mutate(deleteTarget.id);
                    if (deleteTarget?.kind === "lesson") lessonDelete.mutate(deleteTarget.id);
                }}
            />
        </CourseEditorShell>
    );
}
