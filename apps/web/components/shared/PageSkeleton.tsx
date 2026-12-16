import Skeleton from "@/components/shared/Skeleton";
import { cn } from "@/lib/utils";

type PageSkeletonProps = {
  /** Number of placeholder cards/rows to render. */
  rows?: number;
  /** "list" renders horizontal rows, "grid" renders card tiles. */
  variant?: "list" | "grid";
};

/** Generic route-level loading skeleton matching the app's card surfaces. */
export default function PageSkeleton({
  rows = 4,
  variant = "list",
}: PageSkeletonProps) {
  return (
    <div className="space-y-8" role="status">
      <span className="sr-only">Loading page</span>
      <div aria-hidden="true" className="space-y-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div
        aria-hidden="true"
        className={cn(
          "grid gap-4",
          variant === "grid" && "sm:grid-cols-2 xl:grid-cols-3",
        )}
      >
        {Array.from({ length: rows }).map((_, index) =>
          variant === "grid" ? (
            <div
              key={index}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <Skeleton className="aspect-[16/10] w-full rounded-none" />
              <div className="space-y-3 p-4">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ) : (
            <div
              key={index}
              className="flex items-center gap-4 rounded-xl border border-border bg-card p-4"
            >
              <Skeleton className="size-11 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <Skeleton className="h-4 w-48 max-w-full" />
                <Skeleton className="h-3 w-64 max-w-full" />
              </div>
              <Skeleton className="h-8 w-20 shrink-0 rounded-md" />
            </div>
          ),
        )}
      </div>
    </div>
  );
}
