"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getInstructorDashboard } from "@/files/course-editor.functions";
import PageHeader from "@/components/shared/PageHeader";
import StatCard from "@/components/shared/StatCard";
import StatusBadge from "@/components/shared/StatusBadge";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { COURSE_STATUS_LABELS, formatDate } from "@/lib/format";

export default function InstructorDashboard() {
  const { data, isLoading } = useServerQuery(getInstructorDashboard, ["instructor-dashboard"]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Teaching"
        title="Instructor workspace"
        description="Your courses, learners and the work waiting for your attention."
        actions={
          <Button asChild size="sm" className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]">
            <Link href="/instructor/courses/new">
              <Plus className="mr-1 h-3.5 w-3.5" /> New course
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading your workspace" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Published courses" value={data?.stats?.published ?? 0} href="/instructor/courses" />
            <StatCard label="Learners" value={data?.stats?.learners ?? 0} href="/instructor/analytics" />
            <StatCard label="Completions" value={data?.stats?.completions ?? 0} href="/instructor/analytics" />
            <StatCard label="Awaiting grading" value={data?.stats?.pendingGrading ?? 0} href="/instructor/grading" />
          </div>

          <section>
            <div className="flex items-end justify-between">
              <h2 className="text-lg font-bold">Your courses</h2>
              <Link href="/instructor/courses" className="text-xs font-semibold text-primary hover:underline">
                Manage all
              </Link>
            </div>
            <div className="mt-4 space-y-2">
              {!data?.courses?.length ? (
                <EmptyState
                  title="No courses yet"
                  description="Create your first course, add sections and lessons, then submit it for review."
                  action={<Button asChild className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]"><Link href="/instructor/courses/new">Create a course</Link></Button>}
                />
              ) : (
                data.courses.slice(0, 5).map((course) => (
                  <Link
                    key={course.id}
                    href={`/instructor/courses/${encodeURIComponent(course.id)}`}
                    className="surface flex flex-wrap items-center gap-3 p-4 hover:border-primary/40"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{course.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {course.lesson_count || 0} lessons · updated {formatDate(course.updated_date)}
                      </p>
                    </div>
                    <StatusBadge status={course.status} label={COURSE_STATUS_LABELS[course.status]} />
                  </Link>
                ))
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}