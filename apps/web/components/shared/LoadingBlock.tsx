import Skeleton from "@/components/shared/Skeleton";
import { cn } from "@/lib/utils";

type LoadingBlockProps = {
  label?: string;
  rows?: number;
};

const ROW_WIDTHS = ["w-full", "w-11/12", "w-4/5", "w-3/4", "w-2/3", "w-1/2"];

/** Skeleton placeholder for query-driven content areas. */
export default function LoadingBlock({
  label = "Loading",
  rows = 3,
}: LoadingBlockProps) {
  return (
    <div
      role="status"
      className="rounded-xl border border-border/70 bg-card p-5"
    >
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton
            key={index}
            className={cn(
              "h-4",
              ROW_WIDTHS[index % ROW_WIDTHS.length],
            )}
          />
        ))}
      </div>
    </div>
  );
}
