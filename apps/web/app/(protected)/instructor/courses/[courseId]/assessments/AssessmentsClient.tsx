"use client";

import { useClientQuery, useMutation, useQueryClient, useQuery } from "@/lib/client-data-hooks";
import { useState } from "react";
import { Eye, EyeOff, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "@/lib/notifications";
import {
    deleteQuestion,
    listAssessmentsForCourse,
    listQuestions,
    publishAssessment,
    saveAssessment,
    saveQuestion,
} from "@/files/assessment.functions";
import CourseEditorShell from "@/components/CourseEditorShell";
import AssessmentFormDialog from "@/components/AssessmentFormDialog";
import QuestionDialog from "@/components/QuestionDialog";
import LoadingBlock from "@/components/shared/LoadingBlock";
import Skeleton from "@/components/shared/Skeleton";
import QueryState from "@/components/shared/QueryState";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";

export default function AssessmentsClient({ courseId, course, initialAssessments }: { courseId: string; course: import("@/files/api-shapes").ApiRow; initialAssessments: import("@/files/api-shapes").ApiRow[] }) {
    const queryClient = useQueryClient();
    const { data: assessments = [], isLoading, error, refetch } = useClientQuery(
        listAssessmentsForCourse,
        ["course-assessments", courseId],
        { courseId },
        { initialData: initialAssessments },
    );

    const [assessmentDialog, setAssessmentDialog] = useState(null);
    const [questionTarget, setQuestionTarget] = useState(null);
    const [expanded, setExpanded] = useState(null);

    const saveAssessmentFn = (saveAssessment);
    const publishFn = (publishAssessment);
    const saveQuestionFn = (saveQuestion);
    const deleteQuestionFn = (deleteQuestion);

    const refresh = () => queryClient.invalidateQueries({ queryKey: ["course-assessments", courseId] });

    const questionsQuery = useQuery({
        queryKey: ["assessment-questions", expanded],
        queryFn: () => listQuestions({ data: { assessmentId: expanded } }),
        enabled: Boolean(expanded),
    });

    const assessmentMutation = useMutation({
        mutationFn: (payload) => saveAssessmentFn({ data: { courseId, ...payload } }),
        onSuccess: () => {
            setAssessmentDialog(null);
            toast.success("Assessment saved.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The assessment could not be saved."),
    });

    const publishMutation = useMutation({
        mutationFn: (payload) => publishFn({ data: payload }),
        onSuccess: () => {
            toast.success("Assessment updated.");
            refresh();
            queryClient.invalidateQueries({ queryKey: ["assessment-questions", expanded] });
        },
        onError: (error) => toast.error(error?.message || "The assessment could not be published."),
    });

    const questionMutation = useMutation({
        mutationFn: ({ assessmentId, payload }) => saveQuestionFn({ data: { assessmentId, ...payload } }),
        onSuccess: () => {
            setQuestionTarget(null);
            toast.success("Question saved.");
            queryClient.invalidateQueries({ queryKey: ["assessment-questions", expanded] });
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The question could not be saved."),
    });

    const questionDelete = useMutation({
        mutationFn: (questionId) => deleteQuestionFn({ data: { questionId } }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["assessment-questions", expanded] });
            refresh();
        },
        onError: (error) => toast.error(error?.message || "The question could not be removed."),
    });

    if (!course) return <LoadingBlock label="Loading the course" />;

    return (
        <CourseEditorShell course={course.course} active="assessments">
            <div className="space-y-4">
                <div className="flex justify-end">
                    <Button size="sm" onClick={() => setAssessmentDialog({})}>
                        <Plus className="mr-1 h-3.5 w-3.5" /> New assessment
                    </Button>
                </div>

                {isLoading ? (
                    <LoadingBlock label="Loading assessments" />
                ) : error && !assessments.length ? (
                    <QueryState
                        isEmpty
                        error={error}
                        onRetry={() => void refetch().catch(() => undefined)}
                        errorTitle="Assessments could not be loaded"
                    >
                        {null}
                    </QueryState>
                ) : !assessments.length ? (
                    <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                        No assessments yet. Create a quiz, add questions with marks, then publish it to learners.
                    </p>
                ) : (
                    assessments.map((assessment) => (
                        <div key={assessment.id} className="surface">
                            <div className="flex flex-wrap items-center gap-3 p-4">
                                <ListChecks className="h-4 w-4 text-primary" />
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold">{assessment.title}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {assessment.type} · {assessment.questionCount} questions · {assessment.total_marks} marks · pass{" "}
                                        {assessment.pass_mark}%
                                    </p>
                                </div>
                                <StatusBadge status={assessment.status} />
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setExpanded(expanded === assessment.id ? null : assessment.id);
                                        questionsQuery.refetch();
                                    }}
                                >
                                    {expanded === assessment.id ? "Hide questions" : "Questions"}
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => setAssessmentDialog(assessment)}>
                                    <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                        publishMutation.mutate({ assessmentId: assessment.id, publish: assessment.status !== "published" })
                                    }
                                >
                                    {assessment.status === "published" ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                </Button>
                            </div>

                            {expanded === assessment.id && (
                                <div className="border-t border-border/70 p-4">
                                    {questionsQuery.isLoading ? (
                                        <div className="space-y-2" role="status">
                                            <span className="sr-only">Loading questions</span>
                                            {[0, 1, 2].map((row) => (
                                                <Skeleton key={row} className="h-9 w-full" />
                                            ))}
                                        </div>
                                    ) : questionsQuery.error ? (
                                        <p className="text-sm text-muted-foreground" role="alert">
                                            Questions could not be loaded.{" "}
                                            <button
                                                type="button"
                                                onClick={() => void questionsQuery.refetch().catch(() => undefined)}
                                                className="font-semibold text-primary hover:underline"
                                            >
                                                Try again
                                            </button>
                                        </p>
                                    ) : !questionsQuery.data?.questions?.length ? (
                                        <p className="text-sm text-muted-foreground">No questions yet.</p>
                                    ) : (
                                        <ol className="space-y-3">
                                            {questionsQuery.data.questions.map((question, index) => (
                                                <li key={question.id} className="rounded-lg border border-border/70 p-3">
                                                    <div className="flex items-start gap-2">
                                                        <span className="text-xs text-muted-foreground">{index + 1}.</span>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-sm">{question.question_text}</p>
                                                            <p className="mt-1 text-xs text-muted-foreground">
                                                                {question.type} · {question.marks} marks · answer:{" "}
                                                                <span className="font-medium text-foreground">{(question.correct_answers || []).join(", ")}</span>
                                                            </p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            className="text-muted-foreground hover:text-foreground"
                                                            onClick={() => setQuestionTarget({ assessmentId: assessment.id, question })}
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="text-muted-foreground hover:text-destructive"
                                                            onClick={() => questionDelete.mutate(question.id)}
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </button>
                                                    </div>
                                                </li>
                                            ))}
                                        </ol>
                                    )}
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="mt-3"
                                        onClick={() => setQuestionTarget({ assessmentId: assessment.id })}
                                    >
                                        <Plus className="mr-1 h-3.5 w-3.5" /> Add question
                                    </Button>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>

            {assessmentDialog && (
                <AssessmentFormDialog
                    open
                    assessment={assessmentDialog.id ? assessmentDialog : null}
                    saving={assessmentMutation.isPending}
                    onOpenChange={(open) => !open && setAssessmentDialog(null)}
                    onSave={(payload) => assessmentMutation.mutate({ ...payload, assessmentId: assessmentDialog.id })}
                />
            )}

            {questionTarget && (
                <QuestionDialog
                    open
                    question={questionTarget.question}
                    saving={questionMutation.isPending}
                    onOpenChange={(open) => !open && setQuestionTarget(null)}
                    onSave={(payload) =>
                        questionMutation.mutate({
                            assessmentId: questionTarget.assessmentId,
                            payload: { ...payload, questionId: questionTarget.question?.id },
                        })
                    }
                />
            )}
        </CourseEditorShell>
    );
}
