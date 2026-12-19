import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { serverApiRequest } from "@/lib/server-api";
import {
  Award,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  Layers,
  ListChecks,
  PlayCircle,
  Users,
} from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import RatingStars from "@/components/shared/RatingStars";
import EnrolPanel from "@/components/EnrolPanel";
import CourseCard from "@/components/CourseCard";
import EducationalRenderer from "@/components/learning/EducationalRenderer";
import { lessonContentToDoc } from "@/lib/lesson-content";
import { toCatalogCourse, toCourseDetailView } from "@/files/catalog.functions";
import type { ApiRow } from "@/files/api-shapes";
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

function ratingDistribution(reviews: ApiRow[]) {
  const counts = [0, 0, 0, 0, 0];
  for (const review of reviews) {
    const rating = Math.round(Number(review.rating) || 0);
    if (rating >= 1 && rating <= 5) counts[rating - 1] += 1;
  }
  return counts;
}

async function relatedCourses(course: ApiRow, slug: string) {
  const categoryId = course.categoryId ?? course.category?.id;
  const query = categoryId
    ? `catalog/courses?category=${encodeURIComponent(String(categoryId))}&limit=5`
    : "catalog/courses?limit=5&sort=popular";
  const response = await serverApiRequest(query);
  if (!response.ok) return [];
  const payload = (await response.json()) as { items?: ApiRow[] };
  const items = Array.isArray(payload?.items) ? payload.items : [];
  return items
    .filter((item) => item.slug !== slug)
    .slice(0, 4)
    .map(toCatalogCourse);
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
  if (course.slug && course.slug !== slug) {
    redirect(`/courses/${encodeURIComponent(String(course.slug))}`);
  }
  const lessonCount = sections.reduce((total, section) => total + section.lessons.length, 0);
  const moduleCount = sections.length;
  const instructor = course.instructor ?? null;
  const distribution = ratingDistribution(reviews);
  const totalReviews = distribution.reduce((sum, count) => sum + count, 0);
  const related = await relatedCourses(course, slug);

  return (
    <div>
      {course.thumbnail_url && (
        <div className="relative h-44 overflow-hidden sm:h-64 lg:h-80">
          <Image
            src={course.thumbnail_url}
            alt={course.title}
            fill
            unoptimized
            priority
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        </div>
      )}
      <div className="border-b border-border/70 bg-secondary/40">
        <div className="page-shell py-10 sm:py-14">
          <nav className="flex items-center gap-2 text-xs text-muted-foreground">
            <Link href="/courses" className="hover:text-foreground">Courses</Link>
            <span>/</span>
            <span>{course.category_name || "Catalogue"}</span>
          </nav>
          <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_360px]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-primary/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
                  {DIFFICULTY_LABELS[course.difficulty] || "Course"}
                </span>
                {course.category_name && (
                  <span className="rounded-full border border-border/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    {course.category_name}
                  </span>
                )}
              </div>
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
                  <span>({course.review_count || totalReviews} reviews)</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="h-4 w-4" /> {Number(course.enrolment_count || 0).toLocaleString("en-GB")} learners
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4" /> {formatDuration(course.estimated_duration)}
                </span>
                <span className="flex items-center gap-1.5">
                  <Layers className="h-4 w-4" /> {moduleCount} modules · {lessonCount} lessons
                </span>
                <span className="flex items-center gap-1.5">
                  <Globe className="h-4 w-4" /> {course.language || "English"}
                </span>
              </div>
              {instructor && (
                <p className="mt-5 text-sm">
                  Taught by{" "}
                  <Link
                    href={`/instructors/${encodeURIComponent(instructor.id ?? course.instructor_id)}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    {instructor.fullName ?? course.instructor_name}
                  </Link>
                  {instructor.headline ? ` — ${instructor.headline}` : ""}
                </p>
              )}
            </div>

            <div className="lg:-mb-28">
              <EnrolPanel course={course} />
            </div>
          </div>
        </div>
      </div>

      <div className="page-shell grid gap-10 py-12 lg:grid-cols-[1fr_360px] lg:gap-16">
        <div className="max-w-2xl space-y-12">
          {course.description && (() => {
            const descriptionDoc = lessonContentToDoc(String(course.description));
            return descriptionDoc ? (
              <section>
                <h2 className="text-[22px] font-bold">About this course</h2>
                <div className="surface mt-4 p-5 sm:p-6">
                  <EducationalRenderer doc={descriptionDoc} />
                </div>
              </section>
            ) : null;
          })()}

          {course.objectives?.length > 0 && (
            <section>
              <h2 className="text-[22px] font-bold">What you&apos;ll be able to do</h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {course.objectives.map((objective) => (
                  <li key={objective} className="flex gap-2.5 text-sm text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-foreground" /> {objective}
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
                  <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-muted-foreground">
                    {(Array.isArray(course.prerequisites) ? course.prerequisites : [course.prerequisites]).map((item, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" />
                        {item}
                      </li>
                    ))}
                  </ul>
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
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-[22px] font-bold">Curriculum</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  {sections.length} sections · {lessonCount} lessons
                </p>
              </div>
            </div>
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
                        <span className="flex-1">{section.title}</span>
                        <span className="text-xs font-normal text-muted-foreground">{section.lessons.length} lessons</span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-4">
                      <ul className="space-y-2.5">
                        {section.lessons.map((lesson) => (
                          <li key={lesson.id} className="flex items-center gap-2.5 text-sm text-muted-foreground">
                            <PlayCircle className="h-3.5 w-3.5 shrink-0 text-primary/60" />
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

          {instructor && (
            <section>
              <h2 className="text-[22px] font-bold">Your instructor</h2>
              <div className="surface mt-4 flex flex-col gap-5 p-6 sm:flex-row sm:items-start">
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full bg-muted">
                  {(instructor.avatarUrl ?? instructor.avatar_url) ? (
                    <Image
                      src={(instructor.avatarUrl ?? instructor.avatar_url) as string}
                      alt={instructor.fullName ?? course.instructor_name}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-lg font-bold text-muted-foreground">
                      {(instructor.fullName ?? course.instructor_name ?? "I").charAt(0)}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/instructors/${encodeURIComponent(instructor.id ?? course.instructor_id)}`}
                    className="text-lg font-bold hover:text-primary"
                  >
                    {instructor.fullName ?? course.instructor_name}
                  </Link>
                  {instructor.headline && (
                    <p className="mt-0.5 text-sm font-medium text-primary">{instructor.headline}</p>
                  )}
                  {instructor.bio && (
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{instructor.bio}</p>
                  )}
                  {instructor.expertise && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {String(instructor.expertise)
                        .split(",")
                        .map((item) => item.trim())
                        .filter(Boolean)
                        .slice(0, 6)
                        .map((item) => (
                          <span key={item} className="rounded-full border border-border/70 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                            {item}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          <section>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-[22px] font-bold">Learner reviews</h2>
              {totalReviews > 0 && (
                <span className="text-sm text-muted-foreground">
                  {Number(course.rating || 0).toFixed(1)} average · {totalReviews} review{totalReviews === 1 ? "" : "s"}
                </span>
              )}
            </div>
            {reviews.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-border p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  Reviews are published here once learners enrolled in this course write them.
                </p>
              </div>
            ) : (
              <div className="mt-4 grid gap-6 lg:grid-cols-[220px_1fr]">
                <div className="surface h-fit p-5">
                  <div className="flex items-center gap-2">
                    <span className="text-3xl font-bold">{Number(course.rating || 0).toFixed(1)}</span>
                    <RatingStars value={course.rating} />
                  </div>
                  <div className="mt-4 space-y-1.5">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = distribution[star - 1] ?? 0;
                      const pct = totalReviews ? Math.round((count / totalReviews) * 100) : 0;
                      return (
                        <div key={star} className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span className="w-3 tabular-nums">{star}</span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary/70" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-6 text-right tabular-nums">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-4">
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
              </div>
            )}
          </section>

          {Array.isArray(course.faqs) && course.faqs.length > 0 && (
            <section>
              <h2 className="text-[22px] font-bold">Frequently asked questions</h2>
              <Accordion type="multiple" className="mt-4 divide-y divide-border/70 rounded-xl border border-border/80">
                {course.faqs.map((faq: { question?: string; answer?: string }, index: number) => (
                  <AccordionItem key={index} value={`faq-${index}`} className="border-0 px-5">
                    <AccordionTrigger className="py-4 text-left text-sm font-semibold hover:no-underline">
                      {faq.question}
                    </AccordionTrigger>
                    <AccordionContent className="pb-4 text-sm leading-relaxed text-muted-foreground">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          )}

          {related.length > 0 && (
            <section>
              <h2 className="text-[22px] font-bold">Related courses</h2>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                {related.map((item) => (
                  <CourseCard key={item.id} course={item} />
                ))}
              </div>
            </section>
          )}

          <section className="surface p-6">
            <h2 className="text-[18px] font-bold">Course information</h2>
            <dl className="mt-4 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <Layers className="h-4 w-4 text-primary" />
                <dt className="sr-only">Modules</dt>
                <dd>{moduleCount} modules</dd>
              </div>
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <PlayCircle className="h-4 w-4 text-primary" />
                <dt className="sr-only">Lessons</dt>
                <dd>{lessonCount} lessons</dd>
              </div>
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <Clock className="h-4 w-4 text-primary" />
                <dt className="sr-only">Duration</dt>
                <dd>{formatDuration(course.estimated_duration)}</dd>
              </div>
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <FileText className="h-4 w-4 text-primary" />
                <dt className="sr-only">Language</dt>
                <dd>{course.language || "English"}</dd>
              </div>
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <Award className="h-4 w-4 text-primary" />
                <dt className="sr-only">Level</dt>
                <dd>{DIFFICULTY_LABELS[course.difficulty] || course.difficulty}</dd>
              </div>
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <ListChecks className="h-4 w-4 text-primary" />
                <dt className="sr-only">Assessments</dt>
                <dd>Server-graded quizzes and instructor-marked assignments</dd>
              </div>
              <div className="flex items-center gap-2.5 text-muted-foreground">
                <Award className="h-4 w-4 text-primary" />
                <dt className="sr-only">Certificate</dt>
                <dd>{course.grants_certificate ? "Certificate of completion included" : "No certificate"}</dd>
              </div>
            </dl>
          </section>
        </div>
        <div className="hidden lg:block" />
      </div>
    </div>
  );
}
