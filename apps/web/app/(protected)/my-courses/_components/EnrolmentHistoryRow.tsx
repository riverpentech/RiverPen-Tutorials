import StatusBadge from "@/components/shared/StatusBadge";
import { formatPrice } from "@/lib/format";

import type { EnrolmentItem } from "../types";

type EnrolmentHistoryRowProps = {
  enrolment: EnrolmentItem;
};

export default function EnrolmentHistoryRow({
  enrolment,
}: EnrolmentHistoryRowProps) {
  const courseTitle = enrolment.course?.title || "Untitled course";

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4">
      <div>
        <p className="text-sm font-semibold">{courseTitle}</p>
        <p className="text-xs text-muted-foreground">
          {formatPrice(enrolment.amountPaid, enrolment.currency)} paid
        </p>
      </div>
      <StatusBadge status={enrolment.status} />
    </div>
  );
}
