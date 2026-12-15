"use client";

import { useMutation } from "@/lib/client-data-hooks";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/notifications";
import { createCourse } from "@/files/course-editor.functions";
import CourseDetailsForm from "@/components/CourseDetailsForm";
import PageHeader from "@/components/shared/PageHeader";

export default function NewCourseClient({ categories }: { categories: Array<import("@/files/api-shapes").ApiRow & { id: string; name: string }> }) {
    const router = useRouter();
    const create = createCourse;

    const mutation = useMutation({
        mutationFn: (payload) => create({ data: payload }),
        onSuccess: (course) => {
            toast.success("Course created. Add sections and lessons next.");
            router.push(`/instructor/courses/${encodeURIComponent(course.id)}/curriculum`);
        },
        onError: (error) => toast.error(error?.message || "The course could not be created."),
    });

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow="New course"
                title="Create a course"
                description="Start with the details learners see first. You can edit everything before submitting for review."
            />
            <CourseDetailsForm
                initial={{}}
                categories={categories}
                onSubmit={(payload) => mutation.mutate(payload)}
                submitting={mutation.isPending}
                submitLabel="Create course and add curriculum"
            />
        </div>
    );
}
