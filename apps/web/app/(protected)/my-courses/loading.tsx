import PageHeader from "@/components/shared/PageHeader";
import Skeleton from "@/components/shared/Skeleton";

export default function MyCoursesLoading() {
  return (
    <div className="space-y-9">
      <PageHeader
        eyebrow="Learning"
        title="My courses"
        description="Everything you are enrolled in, with the progress the platform has recorded."
      />
      <div role="status">
        <span className="sr-only">Loading your courses</span>
        <div aria-hidden="true" className="space-y-3">
          <Skeleton className="mb-4 h-4 w-28" />
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4">
              <div className="min-w-0 flex-1 space-y-3">
                <Skeleton className="h-4 w-48 max-w-full" />
                <Skeleton className="h-3 w-36 max-w-full" />
                <Skeleton className="h-2 w-64 max-w-full" />
              </div>
              <Skeleton className="h-9 w-24 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
