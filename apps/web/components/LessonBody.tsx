"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import { ExternalLink, FileText, Presentation } from "lucide-react";

type Lesson = {
    id: string;
    title: string;
    type: string;
    content?: string | null;
    media_url?: string | null;
    external_url?: string | null;
    lastPosition?: number;
};

const INLINE_PATTERN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;

function renderInline(text: string): ReactNode[] {
    return text.split(INLINE_PATTERN).map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
            return <strong key={index} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>;
        }
        const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        if (link) {
            const href = link[2];
            const external = /^https?:\/\//i.test(href);
            return (
                <a
                    key={index}
                    href={href}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
                >
                    {link[1]}
                </a>
            );
        }
        return part;
    });
}

function renderBlocks(content: string): ReactNode[] {
    const lines = content.split("\n");
    const blocks: ReactNode[] = [];
    let list: { ordered: boolean; items: string[] } | null = null;

    const flushList = () => {
        if (!list) return;
        const items = list.items.map((item, i) => <li key={i}>{renderInline(item)}</li>);
        blocks.push(
            list.ordered ? (
                <ol key={blocks.length} className="list-decimal space-y-1.5 pl-6 marker:text-muted-foreground">
                    {items}
                </ol>
            ) : (
                <ul key={blocks.length} className="list-disc space-y-1.5 pl-6 marker:text-primary/60">
                    {items}
                </ul>
            ),
        );
        list = null;
    };

    lines.forEach((raw, index) => {
        const line = raw.trimEnd();
        const trimmed = line.trim();

        const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
        if (heading) {
            flushList();
            const level = heading[1].length;
            const cls =
                level === 1
                    ? "text-xl font-bold tracking-tight"
                    : level === 2
                      ? "text-lg font-bold"
                      : "text-base font-semibold";
            const Tag = level === 1 ? "h3" : level === 2 ? "h4" : "h5";
            blocks.push(<Tag key={index} className={cls}>{renderInline(heading[2])}</Tag>);
            return;
        }

        const bullet = trimmed.match(/^[-*]\s+(.*)$/);
        if (bullet) {
            if (!list || list.ordered) {
                flushList();
                list = { ordered: false, items: [] };
            }
            list.items.push(bullet[1]);
            return;
        }

        const numbered = trimmed.match(/^\d+[.)]\s+(.*)$/);
        if (numbered) {
            if (!list || !list.ordered) {
                flushList();
                list = { ordered: true, items: [] };
            }
            list.items.push(numbered[1]);
            return;
        }

        flushList();
        if (trimmed) {
            blocks.push(<p key={index}>{renderInline(trimmed)}</p>);
        }
    });
    flushList();

    return blocks;
}

/** Renders a lesson by content type, including lightweight rich text. */
export default function LessonBody({ lesson, onPosition }: { lesson?: Lesson | null; onPosition?: ((seconds: number) => void) | null }) {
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

            {(lesson.type === "link" || lesson.type === "presentation") && lesson.external_url && (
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
                        {lesson.type === "presentation" ? "Open the presentation" : "Open the linked resource"}
                    </span>
                    <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </a>
            )}

            {lesson.content && (
                <div className="space-y-3 text-[15px] leading-relaxed text-foreground/90 [&_h3]:mt-2 [&_h4]:mt-2 [&_h5]:mt-1">
                    {renderBlocks(lesson.content)}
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
