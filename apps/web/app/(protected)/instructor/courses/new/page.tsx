"use client";

import { useServerQuery, useServerFn, useMutation, useNavigate } from "@/lib/legacy-api-compat";
import { toast } from "sonner";
import { createCourse } from "@/files/course-editor.functions";
import { listCategories } from "@/files/catalog.functions";
import CourseDetailsForm from "@/components/CourseDetailsForm";
import PageHeader from "@/components/shared/PageHeader";

export default function NewCoursePage() {
    const navigate = useNavigate();
    const { data: categories = [] } = useServerQuery(listCategories, ["categories"], {});
    const create = useServerFn(createCourse);

    const mutation = useMutation({
        mutationFn: (payload) => create({ data: payload }),
        onSuccess: (course) => {
            toast.success("Course created. Add sections and lessons next.");
            navigate({ to: "/instructor/courses/$courseId/curriculum", params: { courseId: course.id } });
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