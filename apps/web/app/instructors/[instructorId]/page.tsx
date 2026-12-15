import { Suspense } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { BookOpen, GraduationCap, UserRound } from "lucide-react";

import CourseCard from "@/components/CourseCard";
import EmptyState from "@/components/shared/EmptyState";
import LoadingBlock from "@/components/shared/LoadingBlock";
import Navbar from "@/components/home/Nav";
import { toCatalogCourse } from "@/files/catalog.functions";
import type { ApiRow } from "@/files/api-shapes";
import { serverApiRequest } from "@/lib/server-api";

export default function InstructorPublicPage({
  params,
}: {
  params: Promise<{ instructorId: string }>;
}) {
  return (
    <>
      <div className="page-shell px-4 pt-8 sm:px-8 lg:px-12 xl:px-16">
        <Suspense fallback={<div className="h-24" aria-hidden="true" />}>
          <Navbar />
        </Suspense>
      </div>
      <Suspense fallback={<div className="page-shell py-12"><LoadingBlock label="Loading instructor profile" /></div>}>
        <InstructorProfile params={params} />
      </Suspense>
    </>
  );
}

async function InstructorProfile({
  params,
}: {
  params: Promise<{ instructorId: string }>;
}) {
  const { instructorId } = await params;
  const response = await serverApiRequest(
    `catalog/instructors/${encodeURIComponent(instructorId)}`,
  );
  if (response.status === 404) notFound();
  if (!response.ok) {
    throw new Error(`Could not load instructor profile (${response.status}).`);
  }

  const profile = (await response.json()) as {
    instructor: ApiRow;
    courses: ApiRow[];
  };
  const instructor = profile.instructor;
  const initials = String(instructor.fullName ?? "Instructor")
    .split(/\s+/)
    .map((part: string) => part[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <main className="page-shell space-y-10 px-4 py-10 sm:px-8 sm:py-14 lg:px-12">
      <section className="surface relative overflow-hidden p-6 sm:p-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-brand-blue/10 blur-3xl" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start">
          <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl border border-border bg-muted text-2xl font-semibold text-primary">
            {instructor.avatarUrl ? (
              // Keep the public page resilient when an instructor avatar is unavailable.
              <Image src={instructor.avatarUrl} alt="" width={80} height={80} unoptimized className="size-full rounded-2xl object-cover" />
            ) : initials ? (
              initials
            ) : (
              <UserRound className="size-8" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Instructor</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              {instructor.fullName}
            </h1>
            {instructor.headline && (
              <p className="mt-2 text-lg text-muted-foreground">
                {instructor.headline}
              </p>
            )}
            {instructor.expertise && (
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
                <GraduationCap className="size-4" aria-hidden="true" />
                {instructor.expertise}
              </p>
            )}
            {instructor.bio && (
              <p className="mt-5 max-w-3xl whitespace-pre-line text-sm leading-7 text-muted-foreground sm:text-base">
                {instructor.bio}
              </p>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="instructor-courses-heading" className="space-y-5">
        <div>
          <p className="eyebrow">Published courses</p>
          <h2 id="instructor-courses-heading" className="mt-1.5 text-2xl font-bold sm:text-3xl">
            Learn from this instructor
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {profile.courses.length} {profile.courses.length === 1 ? "course" : "courses"} available in the catalogue.
          </p>
        </div>
        {profile.courses.length ? (
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {profile.courses.map((course) => (
              <CourseCard key={course.id} course={toCatalogCourse(course)} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title="No published courses yet"
            description="This instructor's courses will appear here when they are published."
          />
        )}
      </section>
    </main>
  );
}
