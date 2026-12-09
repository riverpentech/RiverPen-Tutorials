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
    <div className="flex items-center justify-center gap-2 rounded-xl border border-border/70 bg-card py-12 text-sm text-muted-foreground">
      <Loader2 className="h-4 w-4 animate-spin" />
      {label}
      {rows > 1 ? "…" : ""}
    </div>
  );
}