"use client";

import { useServerQuery } from "@/lib/legacy-api-compat";
import Link from "next/link";
import { getAdminOverview } from "@/files/admin.functions";
import PageHeader from "@/components/shared/PageHeader";
import StatCard from "@/components/shared/StatCard";
import LoadingBlock from "@/components/shared/LoadingBlock";
import { formatPrice } from "@/lib/format";

export default function AdminOverview() {
  const { data, isLoading } = useServerQuery(getAdminOverview, ["admin-overview"], undefined, { refetchInterval: 120000 });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Platform overview"
        description="Live counts from the platform's records — no cached or estimated figures."
      />

      {isLoading ? (
        <LoadingBlock label="Loading platform figures" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Registered users" value={data?.users?.total ?? 0} href="/admin/users" />
            <StatCard label="Verified instructors" value={data?.users?.instructors ?? 0} href="/admin/instructors" />
            <StatCard label="Published courses" value={data?.courses?.published ?? 0} href="/admin/courses" />
            <StatCard label="Active enrolments" value={data?.enrolments?.active ?? 0} href="/admin/enrolments" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Payment volume" value={formatPrice(data?.payments?.volume ?? 0)} href="/admin/payments" />
            <StatCard label="Failed payments" value={data?.payments?.failed ?? 0} href="/admin/payments" />
            <StatCard label="Pending applications" value={data?.applications?.pending ?? 0} href="/admin/instructors" />
            <StatCard label="Open reports" value={data?.moderation?.openReports ?? 0} href="/admin/moderation" />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="surface p-5">
              <p className="font-heading text-sm font-bold">Needs attention</p>
              <ul className="mt-3 space-y-2 text-sm">
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">Instructor applications waiting</span>
                  <Link href="/admin/instructors" className="font-semibold text-primary">{data?.applications?.pending ?? 0}</Link>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">Courses pending review</span>
                  <Link href="/admin/courses" className="font-semibold text-primary">{data?.courses?.total - data?.courses?.published || 0}</Link>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">Payments awaiting confirmation</span>
                  <Link href="/admin/payments" className="font-semibold text-primary">{data?.payments?.pending ?? 0}</Link>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-muted-foreground">Open moderation reports</span>
                  <Link href="/admin/moderation" className="font-semibold text-primary">{data?.moderation?.openReports ?? 0}</Link>
                </li>
              </ul>
            </div>
            <div className="surface p-5">
              <p className="font-heading text-sm font-bold">Platform health</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Enrolment and payment changes are transactional at the record level and idempotent: a repeated
                M-Pesa callback or a double tap cannot create a second enrolment or a second charge.
              </p>
              <Link href="/admin/audit" className="mt-4 inline-block text-xs font-semibold text-primary">
                Review the audit log →
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}