import Link from "next/link";
import { CheckCircle2, Circle, PlayCircle } from "lucide-react";
import ProgressBar from "@/components/shared/ProgressBar";

export default function CourseOutline({ courseId, sections, progress, activeLessonId }) {
    return (
        <div className="surface overflow-hidden">
            <div className="border-b border-border/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Course progress</p>
                <div className="mt-2 flex items-center gap-3">
                    <ProgressBar value={progress.percent} />
                    <span className="text-xs font-semibold">{progress.percent}%</span>
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                    {progress.completed} of {progress.total} required lessons complete
                </p>
            </div>
            <div className="max-h-[560px] overflow-y-auto p-2">
                {sections.map((section, index) => (
                    <div key={section.id} className="mb-2">
                        <p className="px-2 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                            {String(index + 1).padStart(2, "0")} · {section.title}
                        </p>
                        <ul>
                            {section.lessons.map((lesson) => {
                                const active = lesson.id === activeLessonId;
                                return (
                                    <li key={lesson.id}>
                                        <Link
                                            to="/learn/$courseId/$lessonId"
                                            params={{ courseId, lessonId: lesson.id }}
                                            className={`flex items-start gap-2 rounded-lg px-2 py-2 text-sm transition-colors ${active ? "bg-primary/5 font-semibold text-primary" : "text-muted-foreground hover:bg-muted"
                                                }`}
                                        >
                                            {lesson.completed ? (
                                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                            ) : active ? (
                                                <PlayCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                            ) : (
                                                <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-border" />
                                            )}
                                            <span className="flex-1 leading-snug">{lesson.title}</span>
                                            <span className="text-[10px] uppercase text-muted-foreground">{lesson.type}</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </div>
        </div>
    );
}