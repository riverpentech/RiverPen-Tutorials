"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import { useParams } from "next/navigation";
import { getCourseForEditor } from "@/files/course-editor.functions";
import { getCourseLearners } from "@/files/instructor.functions";
import CourseEditorShell from "@/components/CourseEditorShell";
import LoadingBlock from "@/components/shared/LoadingBlock";
import StatusBadge from "@/components/shared/StatusBadge";
import ProgressBar from "@/components/shared/ProgressBar";
import { formatDate } from "@/lib/format";

export default function LearnersPage() {
    const { courseId } = useParams<{ courseId: string }>();
    const { data: courseData } = useServerQuery(getCourseForEditor, ["course-editor", courseId], { courseId });
    const { data: learners, isLoading } = useServerQuery(getCourseLearners, ["course-learners", courseId], { courseId });

    if (isLoading || !courseData || !learners) return <LoadingBlock label="Loading learners" />;

    return (
        <CourseEditorShell course={courseData.course} active="learners">
            {!learners.length ? (
                <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
                    No learners have enrolled yet. Published, free courses accept enrolments immediately.
                </p>
            ) : (
                <div className="overflow-hidden rounded-xl border border-border/80">
                    <table className="w-full text-sm">
                        <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3 font-semibold">Learner</th>
                                <th className="px-4 py-3 font-semibold">Status</th>
                                <th className="px-4 py-3 font-semibold">Progress</th>
                                <th className="px-4 py-3 font-semibold">Enrolled</th>
                                <th className="px-4 py-3 font-semibold">Last activity</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/70 bg-card">
                            {learners.map((learner) => (
                                <tr key={learner.id}>
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{learner.learner_name || "Learner"}</p>
                                        <p className="text-xs text-muted-foreground">{learner.learner_email}</p>
                                    </td>
                                    <td className="px-4 py-3"><StatusBadge status={learner.status} /></td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <ProgressBar value={learner.progress_percent} className="w-24" />
                                            <span className="text-xs text-muted-foreground">{Math.round(learner.progress_percent)}%</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">{formatDate(learner.enrolled_at)}</td>
                                    <td className="px-4 py-3 text-muted-foreground">{formatDate(learner.last_activity_at)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </CourseEditorShell>
    );
}