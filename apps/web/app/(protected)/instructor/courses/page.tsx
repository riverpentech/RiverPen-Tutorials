"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getMyCourses } from "@/files/course-editor.functions";
import PageHeader from "@/components/shared/PageHeader";
import LoadingBlock from "@/components/shared/LoadingBlock";
import EmptyState from "@/components/shared/EmptyState";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { COURSE_STATUS_LABELS, formatDate, formatPrice } from "@/lib/format";

export default function MyCoursesPage() {
  const { data, isLoading } = useServerQuery(getMyCourses, ["instructor-courses"]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="My courses"
        description="Draft, submit, publish and maintain the courses you own."
        actions={
          <Button asChild size="sm" className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]">
            <Link href="/instructor/courses/new">
              <Plus className="mr-1 h-3.5 w-3.5" /> New course
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <LoadingBlock label="Loading your courses" />
      ) : !data?.length ? (
        <EmptyState
          title="You have not created a course yet"
          description="A course is built from sections and lessons. Start with the details, then add the curriculum."
          action={<Button asChild className="cursor-none hover:scale-95 rounded-md transition-all duration-200 hover:border-primary/40 active:scale-[0.98]"><Link href="/instructor/courses/new">Create your first course</Link></Button>}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border/80">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Course</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Lessons</th>
                <th className="px-4 py-3 font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {data.map((course) => (
                <tr key={course.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3">
                    <Link
                      href={`/instructor/courses/${encodeURIComponent(course.id)}`}
                      className="font-medium hover:text-primary"
                    >
                      {course.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">{course.category_name || "Uncategorised"}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={course.status} label={COURSE_STATUS_LABELS[course.status]} />
                  </td>
                  <td className="px-4 py-3">{formatPrice(course.price, course.currency)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{course.lesson_count || 0}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(course.updated_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}