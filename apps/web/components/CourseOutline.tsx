"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardList,
  Code,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  ListChecks,
  Lock,
  Music,
  PlayCircle,
  Presentation,
  Search,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";
import ProgressBar from "@/components/shared/ProgressBar";
import type { ApiRow } from "@/files/api-shapes";

const TYPE_ICONS: Record<string, LucideIcon> = {
  video: PlayCircle,
  audio: Music,
  image: ImageIcon,
  pdf: FileText,
  text: BookOpen,
  code: Code,
  link: ExternalLink,
  external: ExternalLink,
  presentation: Presentation,
  quiz: ListChecks,
  assignment: ClipboardList,
  interactive: Workflow,
};

function lessonHref(courseId: string, lessonId: string) {
  return `/learn/${encodeURIComponent(courseId)}/${encodeURIComponent(lessonId)}`;
}

export default function CourseOutline({
  courseId,
  sections,
  progress,
  activeLessonId,
  onNavigate,
}: {
  courseId: string;
  sections: Array<{ id: string; title: string; lessons: ApiRow[] }>;
  progress: { percent: number; completed: number; total: number };
  activeLessonId?: string;
  onNavigate?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const activeSectionId = useMemo(
    () => sections.find((section) => section.lessons.some((lesson) => lesson.id === activeLessonId))?.id,
    [sections, activeLessonId],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sections;
    return sections
      .map((section) => ({
        ...section,
        lessons: section.lessons.filter((lesson) => lesson.title?.toLowerCase().includes(q)),
      }))
      .filter((section) => section.lessons.length > 0);
  }, [sections, query]);

  const toggle = (id: string) => setCollapsed((current) => ({ ...current, [id]: !current[id] }));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border/70 p-4">
        <p className="eyebrow">Course progress</p>
        <div className="mt-2 flex items-center gap-3">
          <ProgressBar value={progress.percent} className="flex-1" />
          <span className="text-sm font-bold tabular-nums">{progress.percent}%</span>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {progress.completed} of {progress.total} lessons complete
        </p>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search lessons"
            className="w-full rounded-lg border border-border/70 bg-background py-1.5 pl-8 pr-8 text-sm outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-primary/50"
            aria-label="Search lessons"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto p-2" aria-label="Course curriculum">
        {filtered.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">No lessons match your search.</p>
        )}
        {filtered.map((section, index) => {
          const isCollapsed = Boolean(collapsed[section.id]) && section.id !== activeSectionId && !query;
          return (
            <div key={section.id} className="mb-1">
              <button
                type="button"
                onClick={() => toggle(section.id)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/60"
                aria-expanded={!isCollapsed}
              >
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                    {String(index + 1).padStart(2, "0")} · {section.title}
                  </span>
                </span>
                <span className="text-[10px] tabular-nums text-muted-foreground">{section.lessons.length}</span>
              </button>
              {!isCollapsed && (
                <ul className="ml-3 border-l border-border/60 pl-1">
                  {section.lessons.map((lesson) => {
                    const active = lesson.id === activeLessonId;
                    const LessonIcon = TYPE_ICONS[lesson.type] ?? Circle;
                    return (
                      <li key={lesson.id}>
                        <Link
                          href={lessonHref(courseId, lesson.id)}
                          onClick={onNavigate}
                          aria-current={active ? "page" : undefined}
                          className={`flex items-start gap-2 rounded-lg px-2 py-2 text-sm transition-colors ${
                            active
                              ? "bg-primary/10 font-semibold text-primary"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          }`}
                        >
                          {lesson.completed ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                          ) : active ? (
                            <LessonIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          ) : lesson.locked ? (
                            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-border" />
                          ) : (
                            <LessonIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-border" />
                          )}
                          <span className="min-w-0 flex-1 leading-snug">{lesson.title}</span>
                          {lesson.duration ? (
                            <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{lesson.duration}m</span>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}
