import { Loader2 } from "lucide-react";

type LoadingBlockProps = {
  label?: string;
  rows?: number;
};

export default function LoadingBlock({
  label = "Loading",
  rows = 1,
}: LoadingBlockProps) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 rounded-xl border border-border/70 bg-card py-12 text-sm text-muted-foreground">
      <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
      {label}
      {rows > 1 ? "…" : ""}
    </div>
  );
}