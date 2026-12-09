import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";
import { COURSE_STATUS_LABELS } from "@/lib/format";

const TABS = [
    { key: "details", label: "Details", path: "/instructor/courses/$courseId" },
    { key: "curriculum", label: "Curriculum", path: "/instructor/courses/$courseId/curriculum" },
    { key: "assessments", label: "Quizzes", path: "/instructor/courses/$courseId/assessments" },
    { key: "assignments", label: "Assignments", path: "/instructor/courses/$courseId/assignments" },
    { key: "learners", label: "Learners", path: "/instructor/courses/$courseId/learners" },
    { key: "analytics", label: "Analytics", path: "/instructor/courses/$courseId/analytics" },
];

export default function CourseEditorShell({ course, active, children }) {
    return (
        <div className="space-y-6">
            <div>
                <Link to="/instructor/courses" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
                    <ArrowLeft className="h-3.5 w-3.5" /> My courses
                </Link>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                    <h1 className="text-[22px] font-bold leading-tight">{course.title}</h1>
                    <StatusBadge status={course.status} label={COURSE_STATUS_LABELS[course.status]} />
                    {course.status === "published" && course.slug && (
                        <Link
                            to="/courses/$slug"
                            params={{ slug: course.slug }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                        >
                            View public page <ExternalLink className="h-3 w-3" />
                        </Link>
                    )}
                </div>
                {course.review_note && ["rejected", "suspended"].includes(course.status) && (
                    <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                        Reviewer note: {course.review_note}
                    </p>
                )}
            </div>

            <nav className="flex gap-1 overflow-x-auto border-b border-border/70 pb-px no-scrollbar">
                {TABS.map((tab) => (
                    <Link
                        key={tab.key}
                        to={tab.path}
                        params={{ courseId: course.id }}
                        className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${active === tab.key
                            ? "border-primary text-primary"
                            : "border-transparent text-muted-foreground hover:text-foreground"
                            }`}
                    >
                        {tab.label}
                    </Link>
                ))}
            </nav>

            {children}
        </div>
    );
}