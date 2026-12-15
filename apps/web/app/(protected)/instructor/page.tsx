import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, Plus, ClipboardList } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import StatusBadge from "@/components/shared/StatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { COURSE_STATUS_LABELS, formatDate } from "@/lib/format";
import { serverApiJson } from "@/lib/server-api";
import type { ApiRow } from "@/files/api-shapes";

export default async function InstructorDashboard() {
  const { data, status } = await serverApiJson<ApiRow>("instructor/dashboard");
  if (status === 401) redirect("/signin?next=%2Finstructor");
  if (status !== 200 || !data) throw new Error(`Could not load instructor workspace (${status}).`);
  const courses = (data.courses ?? []).map((course: ApiRow) => ({
    ...course,
    lesson_count: course.lessonCount ?? 0,
    updated_date: course.updatedAt,
    status: String(course.status).toLowerCase(),
  }));
  const stats = [
    { label: "Published courses", value: data.stats?.published ?? 0, href: "/instructor/courses", icon: BookOpen },
    { label: "Learners", value: data.stats?.learners ?? 0, href: "/instructor/analytics", icon: GraduationCap },
    { label: "Completions", value: data.stats?.completions ?? 0, href: "/instructor/analytics", icon: CheckCircle2 },
    { label: "Awaiting grading", value: data.stats?.pendingGrading ?? 0, href: "/instructor/grading", icon: ClipboardList },
  ];

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-7">
        <PageHeader eyebrow="Teaching" title="Instructor workspace" description="Your courses, learners and the work waiting for your attention." actions={<Button asChild size="sm"><Link href="/instructor/courses/new"><Plus aria-hidden="true" className="mr-1 h-3.5 w-3.5" />New course</Link></Button>} />
      </div>
      <section aria-label="Teaching overview" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ label, value, href, icon: Icon }) => (
          <Link key={label} href={href} className="group rounded-2xl border border-border bg-card p-5 outline-none motion-safe:transition-colors hover:border-primary/50 hover:bg-primary/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
            <div className="flex items-start justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{label}</span>
              <span className="rounded-lg bg-primary/10 p-2 text-primary"><Icon aria-hidden="true" className="size-4" /></span>
            </div>
            <p className="mt-3 font-heading text-3xl font-bold tabular-nums">{value}</p>
          </Link>
        ))}
      </section>
      <section aria-labelledby="courses-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="courses-heading" className="text-lg font-bold">Your courses</h2>
            <p className="mt-1 text-sm text-muted-foreground">Pick up where you left off.</p>
          </div>
          <Link href="/instructor/courses" className="inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">Manage all <ArrowRight aria-hidden="true" className="size-4" /></Link>
        </div>
        <div className="mt-4 space-y-3">
          {!courses.length ? <EmptyState title="No courses yet" description="Create your first course, add sections and lessons, then submit it for review." action={<Button asChild><Link href="/instructor/courses/new">Create a course</Link></Button>} /> : courses.slice(0, 5).map((course: ApiRow) => (
            <Link key={course.id} href={`/instructor/courses/${encodeURIComponent(course.id)}`} className="group surface flex items-center gap-4 p-4 outline-none motion-safe:transition-colors hover:border-primary/50 hover:bg-primary/[0.03] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:p-5">
              <span className="hidden rounded-xl bg-primary/10 p-3 text-primary sm:block"><BookOpen aria-hidden="true" className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold">{course.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{course.lesson_count} lessons · updated {formatDate(course.updated_date)}</p>
                <div className="mt-2 sm:hidden"><StatusBadge status={course.status} label={COURSE_STATUS_LABELS[course.status] ?? course.status} /></div>
              </div>
              <div className="hidden sm:block"><StatusBadge status={course.status} label={COURSE_STATUS_LABELS[course.status] ?? course.status} /></div>
              <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-1" />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
