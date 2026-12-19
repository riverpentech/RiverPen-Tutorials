"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { ClipboardList, ExternalLink, FileText, ListChecks, Presentation, Workflow } from "lucide-react";
import EducationalRenderer from "@/components/learning/EducationalRenderer";
import QuizLesson from "@/components/learning/QuizLesson";
import AssignmentLesson from "@/components/learning/AssignmentLesson";
import { lessonContentToDoc } from "@/lib/lesson-content";

type Lesson = {
    id: string;
    title: string;
    type: string;
    content?: string | null;
    media_url?: string | null;
    external_url?: string | null;
    refId?: string | null;
    ref_id?: string | null;
    lastPosition?: number;
};

type LessonBodyProps = {
    lesson?: Lesson | null;
    onPosition?: ((seconds: number) => void) | null;
    /** Resolved course assessment referenced by a `quiz` lesson. */
    assessment?: { id: string; title?: string | null } | null;
    /** Resolved course assignment referenced by an `assignment` lesson. */
    assignment?: Parameters<typeof AssignmentLesson>[0]["assignment"] | null;
};

/** Renders a lesson by content type using the validated rich-text document. */
export default function LessonBody({ lesson, onPosition, assessment, assignment }: LessonBodyProps) {
    const lastSaved = useRef(0);

    useEffect(() => {
        lastSaved.current = 0;
    }, [lesson?.id]);

    if (!lesson) {
        return (
            <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
                This course has no lessons yet.
            </div>
        );
    }

    const trackTime = (event: React.SyntheticEvent<HTMLMediaElement>) => {
        const seconds = Math.floor(event.currentTarget.currentTime || 0);
        if (!onPosition) return;
        if (seconds - lastSaved.current < 20) return;
        lastSaved.current = seconds;
        onPosition(seconds);
    };

    const restore = (event: React.SyntheticEvent<HTMLMediaElement>) => {
        if ((lesson.lastPosition ?? 0) > 0 && event.currentTarget.currentTime < 1) {
            event.currentTarget.currentTime = lesson.lastPosition ?? 0;
        }
    };

    const doc = lessonContentToDoc(lesson.content);

    return (
        <div className="space-y-5">
            {lesson.type === "video" && lesson.media_url && (
                <video
                    key={lesson.id}
                    src={lesson.media_url}
                    controls
                    controlsList="nodownload"
                    onTimeUpdate={trackTime}
                    onLoadedMetadata={restore}
                    className="aspect-video w-full rounded-xl bg-black"
                />
            )}

            {lesson.type === "audio" && lesson.media_url && (
                <audio key={lesson.id} src={lesson.media_url} controls onTimeUpdate={trackTime} className="w-full" />
            )}

            {lesson.type === "image" && lesson.media_url && (
                <Image src={lesson.media_url} alt={lesson.title} width={1280} height={720} unoptimized className="h-auto w-full rounded-xl border border-border/70" />
            )}

            {lesson.type === "pdf" && lesson.media_url && (
                <div className="rounded-xl border border-border/70 bg-card p-5">
                    <div className="flex items-center gap-3">
                        <FileText className="h-5 w-5 text-primary" />
                        <p className="text-sm font-semibold">This lesson is delivered as a PDF document.</p>
                    </div>
                    <a
                        href={lesson.media_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                    >
                        Open document <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                </div>
            )}

            {(["link", "external", "presentation"] as const).includes(lesson.type as "link" | "external" | "presentation") && lesson.external_url && (
                <a
                    href={lesson.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl border border-border/70 bg-card p-5 hover:border-primary/40"
                >
                    <span className="flex items-center gap-2.5 text-sm font-semibold">
                        {lesson.type === "presentation" ? (
                            <Presentation className="h-4 w-4 text-primary" />
                        ) : (
                            <ExternalLink className="h-4 w-4 text-primary" />
                        )}
                        {lesson.type === "presentation" ? "Open the presentation" : lesson.type === "external" ? "Open the external resource" : "Open the linked resource"}
                    </span>
                    <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </a>
            )}

            {doc && <EducationalRenderer doc={doc} />}

            {lesson.type === "quiz" && assessment && (
                <QuizLesson assessmentId={assessment.id} title={assessment.title} />
            )}

            {lesson.type === "assignment" && assignment && (
                <AssignmentLesson assignment={assignment} />
            )}

            {(["quiz", "assignment", "interactive"] as const).includes(lesson.type as "quiz" | "assignment" | "interactive") &&
                !(lesson.type === "quiz" && assessment) &&
                !(lesson.type === "assignment" && assignment) && (
                <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/[0.05] p-4">
                    {lesson.type === "quiz" ? (
                        <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    ) : lesson.type === "assignment" ? (
                        <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    ) : (
                        <Workflow className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    )}
                    <p className="text-sm text-muted-foreground">
                        {lesson.type === "quiz" && "This lesson is a knowledge check. The instructor has not linked an assessment yet — review the material above, then mark it complete."}
                        {lesson.type === "assignment" && "This lesson involves a written assignment. The instructor has not linked an assignment yet — see the course assessments panel below."}
                        {lesson.type === "interactive" && "This lesson includes an interactive activity. Follow the instructions above, then mark it complete."}
                    </p>
                </div>
            )}

            {!doc && !lesson.media_url && !lesson.external_url && lesson.type !== "quiz" && lesson.type !== "assignment" && lesson.type !== "interactive" && (
                <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    The instructor has not added content to this lesson yet.
                </p>
            )}
        </div>
    );
}
