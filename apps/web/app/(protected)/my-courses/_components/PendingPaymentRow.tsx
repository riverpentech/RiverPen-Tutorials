import Link from "next/link";
import { CreditCard } from "lucide-react";

import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";

import type { EnrolmentItem } from "../types";

type PendingPaymentRowProps = {
  enrolment: EnrolmentItem;
};

export default function PendingPaymentRow({
  enrolment,
}: PendingPaymentRowProps) {
  const courseTitle = enrolment.course?.title || "Untitled course";
  const courseHref = enrolment.course?.slug
    ? `/courses/${enrolment.course.slug}`
    : "/courses";

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{courseTitle}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Access starts only after M-Pesa confirms your payment.
        </p>
      </div>
      <StatusBadge status="PENDING_PAYMENT" />
      <Button asChild size="sm" variant="outline">
        <Link href={courseHref}>
          <CreditCard className="mr-1 h-3.5 w-3.5" />
          Complete payment
        </Link>
      </Button>
    </div>
  );
}
