"use client";

import { useServerQuery, useMutation, useQueryClient } from "@/lib/legacy-api-compat";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
    deleteLesson,
    deleteSection,
    getCourseForEditor,
    saveLesson,
    saveSection,
} from "@/files/course-editor.functions";
import CourseEditorShell from "@/components/CourseEditorShell";
import LessonDialog from "@/components/LessonDialog";
import LoadingBlock from "@/components/shared/LoadingBlock";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function CurriculumPage() {
    const { courseId } = useParams<{ courseId: string }>();
    const queryClient = useQueryClient();
    const { data, isLoading } = useServerQuery(getCourseForEditor, ["course-editor", courseId], { courseId });
    const [sectionTitle, setSectionTitle] = useState("");
    const [openSections, setOpenSections] = useState({});
    const [lessonDialog, setLessonDialog] = useState(null);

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
            toast.success("Lesson removed.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The lesson could not be removed."),
    });

    if (isLoading || !data) return <LoadingBlock label="Loading the curriculum" />;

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
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                            if (confirm(`Delete "${section.title}" and its lessons?`)) sectionDelete.mutate(section.id);
                                        }}
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>

                                {open && (
                                    <div className="divide-y divide-border/60">
                                        {section.lessons.map((lesson) => (
                                            <div key={lesson.id} className="flex items-center gap-3 px-4 py-2.5">
                                                <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                                                    {lesson.type}
                                                </span>
                                                <p className="flex-1 truncate text-sm">{lesson.title}</p>
                                                <span className="text-xs text-muted-foreground">{lesson.duration_minutes || 0} min</span>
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
                                                    onClick={() => {
                                                        if (confirm(`Delete lesson "${lesson.title}"?`)) lessonDelete.mutate(lesson.id);
                                                    }}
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
        </CourseEditorShell>
    );
}