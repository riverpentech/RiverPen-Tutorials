import { cn } from "@/lib/utils";

const TONE = {
  green:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
  yellow:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20",
  red: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20",
  blue: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/20",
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
