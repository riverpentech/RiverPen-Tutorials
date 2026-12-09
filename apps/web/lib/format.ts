// Presentation helpers for consistent formatting across modules.

export function formatPrice(
  amount: number | string | null | undefined,
  currency = "KES",
) {
  const value = Number(amount || 0);
  if (!value) return "Free";
  const locale = currency === "KES" ? "en-KE" : "en-US";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDuration(minutes: number | string | null | undefined) {
  const total = Number(minutes || 0);
  if (!total) return "—";
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${hours}h ${rest}m` : `${hours}h`;
}

export function formatDate(
  value: string | number | Date | null | undefined,
  opts: Intl.DateTimeFormatOptions = {},
) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...opts,
  });
}

export function formatDateTime(
  value: string | number | Date | null | undefined,
) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return `${formatDate(value)} · ${date.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

export function initials(name: string = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function slugify(value: string = "") {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export const DIFFICULTY_LABELS = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const COURSE_STATUS_LABELS = {
  draft: "Draft",
  submitted: "Submitted for review",
  under_review: "Under review",
  approved: "Approved",
  published: "Published",
  rejected: "Rejected",
  suspended: "Suspended",
  archived: "Archived",
};

export const ENROLMENT_STATUS_LABELS = {
  pending_payment: "Pending payment",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
  suspended: "Suspended",
  refunded: "Refunded",
};