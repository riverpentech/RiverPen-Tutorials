"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import { useParams } from "next/navigation";
import { getInstructorAnalytics } from "@/files/instructor.functions";
import { getCourseForEditor } from "@/files/course-editor.functions";
import CourseEditorShell from "@/components/CourseEditorShell";
import StatCard from "@/components/shared/StatCard";
import LoadingBlock from "@/components/shared/LoadingBlock";
import ProgressBar from "@/components/shared/ProgressBar";
import { formatPrice } from "@/lib/format";

export default function CourseAnalyticsPage() {
    const { courseId } = useParams<{ courseId: string }>();
    const { data: course } = useServerQuery(getCourseForEditor, ["course-editor", courseId], { courseId });
    const { data, isLoading } = useServerQuery(getInstructorAnalytics, ["course-analytics", courseId], { courseId });

    if (!course) return <LoadingBlock label="Loading the course" />;
    if (isLoading || !data) return <LoadingBlock label="Crunching the numbers" />;

    const row = data.rows[0] || { learners: 0, completed: 0, completionRate: 0, revenue: 0 };

    return (
        <CourseEditorShell course={course.course} active="analytics">
            <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <StatCard label="Learners" value={row.learners} />
                    <StatCard label="Completed" value={row.completed} />
                    <StatCard label="Completion rate" value={`${row.completionRate}%`} />
                    <StatCard label="Revenue" value={formatPrice(row.revenue)} />
                </div>

                <div className="surface p-6">
                    <p className="text-sm font-semibold">Completion</p>
                    <div className="mt-3 flex items-center gap-3">
                        <ProgressBar value={row.completionRate} className="flex-1" />
                        <span className="text-xs font-semibold">{row.completionRate}%</span>
                    </div>
                    <p className="mt-3 text-xs text-muted-foreground">
                        Completion counts learners who finished every required lesson. Figures are read from enrolment records,
                        not cached counters.
                    </p>
                </div>

                <div className="surface p-6">
                    <p className="text-sm font-semibold">Learner engagement</p>
                    <dl className="mt-4 grid gap-4 sm:grid-cols-3">
                        <div>
                            <dt className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Average progress</dt>
                            <dd className="mt-1 font-heading text-xl font-bold">{data.totals.averageProgress}%</dd>
                        </div>
                        <div>
                            <dt className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Rating</dt>
                            <dd className="mt-1 font-heading text-xl font-bold">{Number(course.course.rating || 0).toFixed(1)}</dd>
                        </div>
                        <div>
                            <dt className="text-xs uppercase tracking-[0.12em] text-muted-foreground">Reviews</dt>
                            <dd className="mt-1 font-heading text-xl font-bold">{course.course.review_count || 0}</dd>
                        </div>
                    </dl>
                </div>
            </div>
        </CourseEditorShell>
    );
}