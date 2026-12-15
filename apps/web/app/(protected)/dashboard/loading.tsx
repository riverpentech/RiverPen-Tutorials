import PageHeader from "@/components/shared/PageHeader";
import Skeleton from "@/components/shared/Skeleton";

export default function DashboardLoading() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Your learning space, quick shortcuts, and recent course activity."
      />
      <div role="status">
        <span className="sr-only">Loading your dashboard</span>
        <div aria-hidden="true" className="space-y-8">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((card) => (
              <div key={card} className="space-y-4 rounded-xl border border-border bg-card p-5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-7 w-16" />
              </div>
            ))}
          </div>
          <div className="space-y-4 rounded-xl border border-border bg-card p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-64 max-w-full" />
            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              {[0, 1, 2].map((card) => (
                <Skeleton key={card} className="h-20 rounded-lg" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
