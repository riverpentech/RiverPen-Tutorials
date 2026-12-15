import type { ReactNode } from "react";
import { Inbox, AlertCircle, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
  variant?: "default" | "error";
  className?: string;
};

export default function EmptyState({
  title,
  description,
  action,
  icon,
  variant = "default",
  className,
}: EmptyStateProps) {
  const Icon = icon ?? (variant === "error" ? AlertCircle : Inbox);

  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-xl border bg-card/50 px-6 py-12 text-center transition-colors duration-300",
        variant === "error"
          ? "border-destructive/30 bg-destructive/[0.03]"
          : "border-border/80 hover:border-border",
        className,
      )}
    >
      {/* Subtle architectural dot matrix */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(color-mix(in_srgb,var(--foreground)_7%,transparent)_1px,transparent_1px)] [background-size:18px_18px] [mask-image:radial-gradient(ellipse_65%_65%_at_50%_40%,#000_40%,transparent_100%)]"
      />

      <div className="relative mx-auto flex max-w-md flex-col items-center">
        {/* Layered concentric icon badge */}
        <div
          className={cn(
            "mb-4 flex size-12 items-center justify-center rounded-2xl border shadow-xs transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-105",
            variant === "error"
              ? "border-destructive/20 bg-destructive/10 text-destructive"
              : "border-border bg-background text-muted-foreground group-hover:border-primary/30 group-hover:text-primary",
          )}
        >
          <Icon className="size-5 stroke-[1.75]" aria-hidden="true" />
        </div>

        <h3 className="font-heading text-base font-bold tracking-tight text-foreground">
          {title}
        </h3>

        {description && (
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}

        {action && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {action}
          </div>
        )}
      </div>
    </div>
  );
}