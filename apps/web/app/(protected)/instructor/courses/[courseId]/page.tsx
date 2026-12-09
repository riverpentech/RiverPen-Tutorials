"use client";

import { useServerQuery, useMutation, useQueryClient, useNavigate } from "@/lib/legacy-api-compat";
import { useParams } from "next/navigation";
import { Archive, Send, Trash2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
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
import LoadingBlock from "@/components/shared/LoadingBlock";
import { Button } from "@/components/ui/button";

export default function CourseDetailsPage() {
    const { courseId } = useParams<{ courseId: string }>();
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const { data, isLoading } = useServerQuery(getCourseForEditor, ["course-editor", courseId], { courseId });
    const { data: categories = [] } = useServerQuery(listCategories, ["categories"], {});

    const update = (updateCourseDetails);
    const submitReview = (submitCourseForReview);
    const publish = (publishCourse);
    const archive = (archiveCourse);
    const remove = (deleteCourse);

    const refresh = () => {
        queryClient.invalidateQueries({ queryKey: ["course-editor", courseId] });
        queryClient.invalidateQueries({ queryKey: ["instructor-courses"] });
    };

    const save = useMutation({
        mutationFn: (payload) => update({ data: { courseId, ...payload } }),
        onSuccess: () => {
            toast.success("Course details saved.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "Changes could not be saved."),
    });

    const transition = useMutation<string>({
        mutationFn: async (action) => {
            if (action === "submit") return submitReview({ data: { courseId } });
            if (action === "publish") return publish({ data: { courseId } });
            if (action === "archive") return archive({ data: { courseId } });
            if (action === "delete") return remove({ data: { courseId } });
            return null;
        },
        onSuccess: (_, action) => {
            if (action === "delete") {
                toast.success("Draft deleted.");
                queryClient.invalidateQueries({ queryKey: ["instructor-courses"] });
                navigate({ to: "/instructor/courses" });
                return;
            }
            toast.success("Course updated.");
            refresh();
        },
        onError: (error) => toast.error(error?.message || "That action could not be completed."),
    });

    if (isLoading || !data) return <LoadingBlock label="Loading the course" />;

    const { course } = data;
    const canEdit = !["suspended", "archived"].includes(course.status);

    return (
        <CourseEditorShell course={course} active="details">
            <div className="flex flex-wrap items-center gap-2">
                {["draft", "rejected"].includes(course.status) && (
                    <Button size="sm" onClick={() => transition.mutate("submit")} disabled={transition.isPending}>
                        <Send className="mr-1 h-3.5 w-3.5" /> Submit for review
                    </Button>
                )}
                {course.status === "approved" && (
                    <Button size="sm" onClick={() => transition.mutate("publish")} disabled={transition.isPending}>
                        <UploadCloud className="mr-1 h-3.5 w-3.5" /> Publish course
                    </Button>
                )}
                {course.status === "submitted" && (
                    <span className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700">
                        Waiting for an administrator to review this course
                    </span>
                )}
                {["published", "approved"].includes(course.status) && (
                    <Button size="sm" variant="outline" onClick={() => transition.mutate("archive")} disabled={transition.isPending}>
                        <Archive className="mr-1 h-3.5 w-3.5" /> Archive
                    </Button>
                )}
                {course.status === "draft" && (
                    <Button size="sm" variant="outline" onClick={() => transition.mutate("delete")} disabled={transition.isPending}>
                        <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete draft
                    </Button>
                )}
            </div>

            {!canEdit && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    This course is locked by an administrator and cannot be edited.
                </p>
            )}

            <CourseDetailsForm
                key={course.updated_date}
                initial={course}
                categories={categories}
                onSubmit={(payload) => canEdit && save.mutate(payload)}
                submitting={save.isPending}
            />
        </CourseEditorShell>
    );
}