import {
  BookOpen,
  Flag,
  GraduationCap,
  Info,
  Lightbulb,
  ListChecks,
  Pencil,
  Star,
  Target,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { CALLOUT_KINDS, isCalloutKind, type CalloutKind } from "@/lib/lesson-content";

const KIND_STYLES: Record<CalloutKind, { icon: LucideIcon; classes: string; iconClass: string }> = {
  info: {
    icon: Info,
    classes: "border-primary/40 bg-primary/[0.06]",
    iconClass: "text-primary",
  },
  important: {
    icon: Star,
    classes: "border-warning/50 bg-warning/10",
    iconClass: "text-warning",
  },
  warning: {
    icon: TriangleAlert,
    classes: "border-danger/50 bg-danger/10",
    iconClass: "text-danger",
  },
  tip: {
    icon: Lightbulb,
    classes: "border-success/50 bg-success/10",
    iconClass: "text-success",
  },
  definition: {
    icon: BookOpen,
    classes: "border-primary/40 bg-accent/50",
    iconClass: "text-primary",
  },
  example: {
    icon: GraduationCap,
    classes: "border-primary/40 bg-primary/[0.06]",
    iconClass: "text-primary",
  },
  exercise: {
    icon: Pencil,
    classes: "border-warning/50 bg-warning/10",
    iconClass: "text-warning",
  },
  takeaway: {
    icon: Flag,
    classes: "border-accent-foreground/30 bg-accent/60",
    iconClass: "text-accent-foreground",
  },
  objectives: {
    icon: Target,
    classes: "border-primary/40 bg-primary/[0.06]",
    iconClass: "text-primary",
  },
  summary: {
    icon: ListChecks,
    classes: "border-border bg-muted/40",
    iconClass: "text-muted-foreground",
  },
};

export default function CalloutBlock({
  kind,
  title,
  children,
}: {
  kind?: unknown;
  title?: unknown;
  children?: React.ReactNode;
}) {
  const resolved: CalloutKind = isCalloutKind(kind) ? kind : "info";
  const style = KIND_STYLES[resolved];
  const Icon = style.icon;
  const heading = typeof title === "string" && title.trim() ? title.trim() : CALLOUT_KINDS[resolved].label;

  return (
    <aside
      className={`my-5 rounded-xl border-l-4 ${style.classes} px-5 py-4`}
      aria-label={heading}
    >
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 shrink-0 ${style.iconClass}`} aria-hidden="true" />
        <p className={`text-[13px] font-bold uppercase tracking-[0.08em] ${style.iconClass}`}>
          {heading}
        </p>
      </div>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-foreground/90">{children}</div>
    </aside>
  );
}
