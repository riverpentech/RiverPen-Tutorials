import { cn } from "@/lib/utils";

type SkeletonProps = {
  className?: string;
};

/** Pulsing placeholder block for loading states. Respects reduced motion via CSS. */
export default function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("rounded-md bg-muted motion-safe:animate-pulse", className)}
    />
  );
}
