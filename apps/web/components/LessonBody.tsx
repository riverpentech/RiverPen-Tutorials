"use client";

import { useEffect, useRef } from "react";
import { ExternalLink, FileText } from "lucide-react";

/** Renders a lesson by content type. Text is rendered as plain paragraphs. */
export default function LessonBody({ lesson, onPosition }) {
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

    const trackTime = (event) => {
        const seconds = Math.floor(event.currentTarget.currentTime || 0);
        if (!onPosition) return;
        if (seconds - lastSaved.current < 20) return;
        lastSaved.current = seconds;
        onPosition(seconds);
    };

    const restore = (event) => {
        if (lesson.lastPosition > 0 && event.currentTarget.currentTime < 1) {
            event.currentTarget.currentTime = lesson.lastPosition;
        }
    };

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
                <img src={lesson.media_url} alt={lesson.title} className="w-full rounded-xl border border-border/70" />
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

            {(lesson.type === "link" || lesson.type === "presentation") && lesson.external_url && (
                <a
                    href={lesson.external_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between rounded-xl border border-border/70 bg-card p-5 hover:border-primary/40"
                >
                    <span className="text-sm font-semibold">Open the linked resource</span>
                    <ExternalLink className="h-4 w-4 text-primary" />
                </a>
            )}

            {lesson.content && (
                <div className="space-y-3 text-[15px] leading-relaxed text-foreground/90">
                    {lesson.content.split("\n").filter((line) => line.trim()).map((line, index) => (
                        <p key={index}>{line}</p>
                    ))}
                </div>
            )}

            {!lesson.content && !lesson.media_url && !lesson.external_url && (
                <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    The instructor has not added content to this lesson yet.
                </p>
            )}
        </div>
    );
}