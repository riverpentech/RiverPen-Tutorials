"use client";

import { useClientQuery, useMutation, useQueryClient } from "@/lib/client-data-hooks";
import { useState } from "react";
import { Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "@/lib/notifications";
import {
    deleteAssignment,
    listAssignmentsForCourse,
    publishAssignment,
    saveAssignment,
} from "@/files/assignment.functions";
import CourseEditorShell from "@/components/CourseEditorShell";
import AssignmentFormDialog from "@/components/AssignmentFormDialog";
import LoadingBlock from "@/components/shared/LoadingBlock";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import ConfirmActionDialog from "@/components/shared/ConfirmActionDialog";
import { formatDateTime } from "@/lib/format";

export default function AssignmentsClient({ courseId, course, initialAssignments }: { courseId: string; course: import("@/files/api-shapes").ApiRow; initialAssignments: import("@/files/api-shapes").ApiRow[] }) {
    const queryClient = useQueryClient();
    const { data: assignments = [], isLoading } = useClientQuery(
        listAssignmentsForCourse,
        ["course-assignments", courseId],
        { courseId },
        { initialData: initialAssignments },
    );
    const [dialog, setDialog] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const save = (saveAssignment);
    const publish = (publishAssignment);
    const remove = (deleteAssignment);

    const refresh = () => queryClient.invalidateQueries({ queryKey: ["course-assignments", courseId] });

    const saveMutation = useMutation({
        mutationFn: (payload) => save({ data: { courseId, ...payload } }),
        onSuccess: () => {
            setDialog(null);
            toast.success("Assignment saved.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The assignment could not be saved."),
    });

    const publishMutation = useMutation({
        mutationFn: (payload) => publish({ data: payload }),
        onSuccess: () => {
            toast.success("Assignment updated.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "That change could not be applied."),
    });

    const deleteMutation = useMutation<string>({
        mutationFn: (assignmentId) => remove({ data: { assignmentId } }),
        onSuccess: () => {
            toast.success("Assignment deleted.");
            setDeleteTarget(null);
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The assignment could not be deleted."),
    });

    if (!course) return <LoadingBlock label="Loading the course" />;

    return (
        <CourseEditorShell course={course.course} active="assignments">
            <div className="space-y-4">
                <div className="flex justify-end">
                    <Button size="sm" onClick={() => setDialog({})}>
                        <Plus className="mr-1 h-3.5 w-3.5" /> New assignment
                    </Button>
                </div>

                {isLoading ? (
                    <LoadingBlock label="Loading assignments" />
                ) : !assignments.length ? (
                    <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No assignments yet. Published assignments appear in learners&apos; assignment list and can be graded.
                    </p>
                ) : (
                    assignments.map((assignment) => (
                        <div key={assignment.id} className="surface flex flex-wrap items-center gap-3 p-4">
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-semibold">{assignment.title}</p>
                                <p className="text-xs text-muted-foreground">
                                    {assignment.max_marks} marks
                                    {assignment.due_date ? ` · due ${formatDateTime(assignment.due_date)}` : ""} ·{" "}
                                    {assignment.submissionCount} submitted · {assignment.gradedCount} graded
                                </p>
                            </div>
                            <StatusBadge status={assignment.status} />
                            <Button size="sm" variant="ghost" onClick={() => setDialog(assignment)}>
                                <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                    publishMutation.mutate({ assignmentId: assignment.id, publish: assignment.status !== "published" })
                                }
                            >
                                {assignment.status === "published" ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </Button>
                            <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setDeleteTarget(assignment)}
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    ))
                )}
            </div>

            {dialog && (
                <AssignmentFormDialog
                    open
                    assignment={dialog.id ? dialog : null}
                    saving={saveMutation.isPending}
                    onOpenChange={(open) => !open && setDialog(null)}
                    onSave={(payload) => saveMutation.mutate({ ...payload, assignmentId: dialog.id })}
                />
            )}
            <ConfirmActionDialog
                open={Boolean(deleteTarget)}
                title={`Delete ${deleteTarget?.title ?? "assignment"}?`}
                description="This also removes its submissions and grading history. This action cannot be undone."
                pending={deleteMutation.isPending}
                onCancel={() => setDeleteTarget(null)}
                onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            />
        </CourseEditorShell>
    );
}
