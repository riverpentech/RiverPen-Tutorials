import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { serverApiRequest } from "@/lib/server-api";
import { CheckCircle2, Clock, Globe, PlayCircle, Users } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import RatingStars from "@/components/shared/RatingStars";
import EnrolPanel from "@/components/EnrolPanel";
import { toCourseDetailView } from "@/files/catalog.functions";
import { DIFFICULTY_LABELS, formatDate, formatDuration } from "@/lib/format";
import LoadingBlock from "@/components/shared/LoadingBlock";
import Navbar from "@/components/home/Nav";

export default function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <>
      <div className="page-shell px-4 pt-8 sm:px-8 lg:px-12 xl:px-16">
        <Suspense fallback={<div className="h-24" aria-hidden="true" />}>
          <Navbar />
        </Suspense>
      </div>
      <Suspense fallback={<div className="page-shell py-10"><LoadingBlock label="Loading course details" /></div>}>
        <CourseDetailContent params={params} />
      </Suspense>
    </>
  );
}

async function CourseDetailContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const response = await serverApiRequest(`catalog/courses/${encodeURIComponent(slug)}`);
  if (response.status === 404) notFound();
  if (!response.ok) throw new Error(`Could not load course (${response.status}).`);
  const { course, sections, reviews } = toCourseDetailView(await response.json());
  const lessonCount = sections.reduce((total, section) => total + section.lessons.length, 0);

  return (
    <div>
      <div className="border-b border-border/70 bg-secondary/40">
        <div className="page-shell py-10 sm:py-14">
          <nav className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/courses" className="hover:text-foreground">Courses</Link>
            <span>/</span>
            <span>{course.category_name || "Catalogue"}</span>
          </nav>
          <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_360px]">
            <div>
              <span className="rounded-full bg-primary/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                {DIFFICULTY_LABELS[course.difficulty] || "Course"}
              </span>
              <h1 className="mt-4 max-w-2xl text-[30px] font-bold leading-tight sm:text-[40px]">{course.title}</h1>
              {course.short_description && (
                <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
                  {course.short_description}
                </p>
              )}
              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <RatingStars value={course.rating} />
                  <span className="font-semibold text-foreground">{Number(course.rating || 0).toFixed(1)}</span>
                  <span>({course.review_count || 0} reviews)</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="h-4 w-4" /> {Number(course.enrolment_count || 0).toLocaleString("en-GB")} learners
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" /> {formatDuration(course.estimated_duration)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Globe className="h-4 w-4" /> {course.language || "English"}
                </span>
              </div>
              <p className="mt-5 text-sm">
                Taught by{" "}
                <Link
                  href={`/instructors/${encodeURIComponent(course.instructor_id)}`}
                  className="font-semibold text-primary hover:underline"
                >
                  {course.instructor_name}
                </Link>
              </p>
            </div>

            <div className="lg:-mb-28">
              <EnrolPanel course={course} />
            </div>
          </div>
        </div>
      </div>

      <div className="page-shell grid gap-10 py-12 lg:grid-cols-[1fr_360px] lg:gap-16">
        <div className="max-w-2xl space-y-12">
          {course.description && (
            <section>
              <h2 className="text-[22px] font-bold">About this course</h2>
              <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-muted-foreground">
                {course.description.split("\n").filter((line) => line.trim()).map((line, index) => (
                  <p key={index}>{line}</p>
                ))}
              </div>
            </section>
          )}

          {course.objectives?.length > 0 && (
            <section>
              <h2 className="text-[22px] font-bold">What you&apos;ll be able to do</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {course.objectives.map((objective) => (
                  <li key={objective} className="flex gap-2.5 text-sm text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" /> {objective}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(course.prerequisites || course.target_audience) && (
            <section className="grid gap-6 sm:grid-cols-2">
              {course.prerequisites && (
                <div className="surface p-5">
                  <p className="eyebrow">Prerequisites</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{course.prerequisites}</p>
                </div>
              )}
              {course.target_audience && (
                <div className="surface p-5">
                  <p className="eyebrow">Who it&apos;s for</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{course.target_audience}</p>
                </div>
              )}
            </section>
          )}

          <section>
            <h2 className="text-[22px] font-bold">Curriculum</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              {sections.length} sections · {lessonCount} lessons
            </p>
            {sections.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                The curriculum for this course is being finalised.
              </p>
            ) : (
              <Accordion type="multiple" className="mt-4 divide-y divide-border/70 rounded-xl border border-border/80">
                {sections.map((section, index) => (
                  <AccordionItem key={section.id} value={section.id} className="border-0 px-5">
                    <AccordionTrigger className="py-4 text-left text-sm font-semibold hover:no-underline">
                      <span className="flex items-center gap-3">
                        <span className="font-mono text-xs text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                        {section.title}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-4">
                      <ul className="space-y-2.5">
                        {section.lessons.map((lesson) => (
                          <li key={lesson.id} className="flex items-center gap-2.5 text-sm text-muted-foreground">
                            <PlayCircle className="h-3.5 w-3.5 text-primary/60" />
                            <span className="flex-1">{lesson.title}</span>
                            <span className="text-xs">{lesson.duration ? `${lesson.duration} min` : ""}</span>
                            {lesson.isFreePreview && (
                              <Link
                                href={`/courses/${encodeURIComponent(slug)}/preview/${encodeURIComponent(lesson.id)}`}
                                className="rounded-full border border-primary/30 px-2 py-1 text-[10px] font-semibold text-primary hover:bg-primary/5"
                              >
                                Preview
                              </Link>
                            )}
                          </li>
                        ))}
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            )}
          </section>

          <section>
            <h2 className="text-[22px] font-bold">Learner reviews</h2>
            {reviews.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-border p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  Reviews are published here once learners enrolled in this course write them.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {reviews.map((review) => (
                  <div key={review.id} className="surface p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">{review.learner_name}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(review.created_date)}</p>
                      </div>
                      <RatingStars value={review.rating} size={14} />
                    </div>
                    {review.title && <p className="mt-3 font-heading text-sm font-bold">{review.title}</p>}
                    {review.body && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{review.body}</p>}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
        <div className="hidden lg:block" />
      </div>
    </div>
  );
}
