import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowRight, BookOpen, CircleDollarSign, ClipboardList, CreditCard, GraduationCap, ShieldCheck, Siren, UserCheck, Users } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import { formatPrice } from "@/lib/format";
import { serverApiJson } from "@/lib/server-api";
import type { ApiRow } from "@/files/api-shapes";

export default async function AdminOverview() {
  const { data, status } = await serverApiJson<ApiRow>("admin/overview");
  if (status === 401) redirect("/signin?next=%2Fadmin");
  if (status !== 200 || !data) throw new Error(`Could not load platform overview (${status}).`);

  const metrics = [
    { label: "Registered users", value: data.users?.total ?? 0, href: "/admin/users", icon: Users },
    { label: "Verified instructors", value: data.users?.instructors ?? 0, href: "/admin/instructors", icon: UserCheck },
    { label: "Published courses", value: data.courses?.published ?? 0, href: "/admin/courses", icon: BookOpen },
    { label: "Active enrolments", value: data.enrolments?.active ?? 0, href: "/admin/enrolments", icon: GraduationCap },
    { label: "Payment volume", value: formatPrice(data.payments?.volume ?? 0), href: "/admin/payments", icon: CircleDollarSign },
    { label: "Failed payments", value: data.payments?.failed ?? 0, href: "/admin/payments", icon: CreditCard },
    { label: "Pending applications", value: data.applications?.pending ?? 0, href: "/admin/instructors", icon: ClipboardList },
    { label: "Open reports", value: data.moderation?.openReports ?? 0, href: "/admin/moderation", icon: Siren },
  ];
  const attention = [
    { label: "Instructor applications waiting", value: data.applications?.pending ?? 0, href: "/admin/instructors" },
    { label: "Courses pending review", value: Math.max(0, (data.courses?.total ?? 0) - (data.courses?.published ?? 0)), href: "/admin/courses" },
    { label: "Payments awaiting confirmation", value: data.payments?.pending ?? 0, href: "/admin/payments" },
    { label: "Open moderation reports", value: data.moderation?.openReports ?? 0, href: "/admin/moderation" },
  ];

  return (
    <div className="space-y-8 pb-4">
      <PageHeader eyebrow="Administration" title="Platform overview" description="Live counts from the platform's records — no cached or estimated figures." />
      <section aria-labelledby="overview-metrics">
        <div className="mb-4 flex items-baseline justify-between gap-4">
          <h2 id="overview-metrics" className="font-heading text-lg font-bold">Platform at a glance</h2>
          <span className="text-xs font-medium text-muted-foreground">Current records</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map(({ label, value, href, icon: Icon }) => (
            <Link key={label} href={href} className="surface group flex min-w-0 flex-col gap-5 p-5 transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none">
              <div className="flex items-start justify-between gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon aria-hidden="true" className="size-5" /></span>
                <ArrowDownRight aria-hidden="true" className="size-4 text-muted-foreground group-hover:text-primary" />
              </div>
              <div className="min-w-0">
                <p className="break-words font-heading text-2xl font-bold tabular-nums sm:text-[28px]">{value}</p>
                <p className="mt-1 text-sm text-muted-foreground">{label}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="attention-heading" className="surface p-5 sm:p-6">
          <h2 id="attention-heading" className="font-heading text-lg font-bold">Needs attention</h2>
          <p className="mt-1 text-sm text-muted-foreground">Review items across the platform.</p>
          <ul className="mt-4 divide-y divide-border">
            {attention.map(({ label, value, href }) => (
              <li key={label}>
                <Link href={href} className="group flex min-h-12 items-center justify-between gap-4 rounded-md py-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  <span className="text-muted-foreground group-hover:text-foreground">{label}</span>
                  <span className="flex shrink-0 items-center gap-2 font-semibold tabular-nums text-primary">{value}<ArrowRight aria-hidden="true" className="size-4" /></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="health-heading" className="surface flex flex-col items-start p-5 sm:p-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck aria-hidden="true" className="size-5" /></span>
          <h2 id="health-heading" className="mt-4 font-heading text-lg font-bold">Platform health</h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">Enrolment and payment changes are transactional at the record level and idempotent: a repeated M-Pesa callback or a double tap cannot create a second enrolment or charge.</p>
          <Link href="/admin/audit" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Review the audit log <ArrowRight aria-hidden="true" className="size-4" /></Link>
        </section>
      </div>
    </div>
  );
}
