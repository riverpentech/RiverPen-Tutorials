import Link from "next/link";
import { Plus } from "lucide-react";
import { serverApiJson } from "@/lib/server-api";
import type { ApiRow } from "@/files/api-shapes";
import PageHeader from "@/components/shared/PageHeader";
import EmptyState from "@/components/shared/EmptyState";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { COURSE_STATUS_LABELS, formatDate, formatPrice } from "@/lib/format";

export default async function MyInstructorCoursesPage() {
  const { data, status } = await serverApiJson<ApiRow[]>("instructor/courses");
  if (status === 401) return <EmptyState title="Sign in to continue" description="Your instructor session has expired." action={<Button asChild><Link href="/signin">Sign in</Link></Button>} />;
  if (status !== 200 || !data) throw new Error(`Could not load instructor courses (${status}).`);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Teaching"
        title="My courses"
        description="Draft, submit, publish and maintain the courses you own."
        actions={<Button asChild size="sm"><Link href="/instructor/courses/new"><Plus className="mr-1 h-3.5 w-3.5" />New course</Link></Button>}
      />
      {!data.length ? (
        <EmptyState title="You have not created a course yet" description="A course is built from sections and lessons. Start with the details, then add the curriculum." action={<Button asChild><Link href="/instructor/courses/new">Create your first course</Link></Button>} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border/80">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Course</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Lessons</th><th className="px-4 py-3">Updated</th></tr></thead>
            <tbody className="divide-y divide-border/70 bg-card">
              {data.map((course) => (
                <tr key={course.id} className="hover:bg-muted/40">
                  <td className="px-4 py-3"><Link href={`/instructor/courses/${encodeURIComponent(course.id)}`} className="font-medium hover:text-primary">{course.title}</Link><p className="text-xs text-muted-foreground">{course.categoryName || "Uncategorised"}</p></td>
                  <td className="px-4 py-3"><StatusBadge status={course.status} label={COURSE_STATUS_LABELS[course.status] ?? course.status} /></td>
                  <td className="px-4 py-3">{formatPrice(course.price, course.currency)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{course.lessonCount ?? 0}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(course.updatedAt ?? course.updated_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
