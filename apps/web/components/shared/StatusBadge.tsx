import { cn } from "@/lib/utils";

const TONE = {
  green:
    "border-success/30 bg-success/10 text-success",
  yellow:
    "border-warning/30 bg-warning/10 text-warning",
  red: "border-danger/30 bg-danger/10 text-danger",
  blue: "border-info/30 bg-info/10 text-info",
  purple:
    "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/20",
  gray: "bg-muted text-muted-foreground border-border",
} as const;

type ToneKey = keyof typeof TONE;

const MAP: Record<string, ToneKey> = {
  published: "green",
  approved: "green",
  active: "green",
  successful: "green",
  completed: "blue",
  graded: "green",
  visible: "green",
  draft: "gray",
  archived: "gray",
  pending: "yellow",
  pending_payment: "yellow",
  initiated: "gray",
  submitted: "blue",
  under_review: "blue",
  in_progress: "yellow",
  flagged: "yellow",
  open: "yellow",
  rejected: "red",
  suspended: "red",
  failed: "red",
  cancelled: "gray",
  expired: "gray",
  refunded: "purple",
  reversed: "red",
  hidden: "red",
  resolved: "green",
  dismissed: "gray",
  returned: "yellow",
};

const LABELS: Record<string, string> = {
  pending_payment: "Pending payment",
  under_review: "Under review",
  in_progress: "In progress",
};

type StatusBadgeProps = {
  status?: string | null;
  tone?: ToneKey;
  label?: string;
  className?: string;
};

export default function StatusBadge({
  status,
  tone,
  label,
  className,
}: StatusBadgeProps) {
  const key = String(status || "").toLowerCase();
  const color: ToneKey = tone || MAP[key] || "gray";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize",
        TONE[color],
        className,
      )}
    >
      {label || LABELS[key] || key.replace(/_/g, " ")}
    </span>
  );
}
