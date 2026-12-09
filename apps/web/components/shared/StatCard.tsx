import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type StatCardProps = {
  label: string;
  value: ReactNode;
  hint?: string;
  to?: string;
  icon?: LucideIcon;
};

export default function StatCard({
  label,
  value,
  hint,
  to,
  icon: Icon,
}: StatCardProps) {
  const body = (
    <div className="surface p-5 transition-colors hover:border-border">
      <div className="flex items-start justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
        {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
      </div>
      <p className="mt-2 font-heading text-[26px] font-bold leading-none">{value}</p>
      {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
  return to ? <Link href={to} className="block">{body}</Link> : body;
}