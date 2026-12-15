import Link from "next/link";
import { Clock, Users } from "lucide-react";
import Image from "next/image";
import RatingStars from "@/components/shared/RatingStars";
import { DIFFICULTY_LABELS, formatDuration, formatPrice } from "@/lib/format";

export default function CourseCard({ course }) {
    return (
        <Link
            href={`/courses/${encodeURIComponent(course.slug)}`}
            className="group flex h-full flex-col overflow-hidden rounded-xl border border-border/80 bg-card transition-all duration-300 hover:-translate-y-0.5 hover:border-border hover:shadow-[0_18px_40px_-24px_rgba(15,30,61,0.45)]"
        >
            <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                {course.thumbnail_url ? (
                    <Image
                        src={course.thumbnail_url}
                        alt={course.title}
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                ) : (
                    <div className="flex h-full items-center justify-center text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        No cover
                    </div>
                )}
                <span className="absolute left-3 top-3 rounded-full bg-background/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
                    {DIFFICULTY_LABELS[course.difficulty] || "Course"}
                </span>
            </div>

            <div className="flex flex-1 flex-col p-5">
                <p className="eyebrow">{course.category_name}</p>
                <h3 className="mt-2 text-[17px] font-bold leading-snug text-foreground group-hover:text-primary">
                    {course.title}
                </h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{course.instructor_name}</p>

                <div className="mt-3 flex items-center gap-2">
                    <RatingStars value={course.rating} />
                    <span className="text-xs font-semibold text-foreground">{Number(course.rating || 0).toFixed(1)}</span>
                    <span className="text-xs text-muted-foreground">({course.review_count || 0})</span>
                </div>

                <div className="mt-4 flex items-center gap-4 border-t border-border/70 pt-4 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" /> {formatDuration(course.estimated_duration)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" /> {Number(course.enrolment_count || 0).toLocaleString("en-GB")}
                    </span>
                    <span className="ml-auto font-heading text-sm font-bold text-foreground">
                        {formatPrice(course.price, course.currency)}
                    </span>
                </div>
            </div>
        </Link>
    );
}