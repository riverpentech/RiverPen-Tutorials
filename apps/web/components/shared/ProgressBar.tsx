import { cn } from "@/lib/utils";

type ProgressBarProps = {
  value?: number;
  className?: string;
  tone?: "primary" | "accent";
  label?: string;
};

export default function ProgressBar({
  value = 0,
  className,
  tone = "primary",
  label,
}: ProgressBarProps) {
  const percent = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  return (
    <div
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className={tone === "accent" ? "h-full rounded-full bg-accent" : "h-full rounded-full bg-primary"}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
