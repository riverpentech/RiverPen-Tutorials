import Link from "next/link";
import { Check, PlayCircle, Star } from "lucide-react";

import ReviewDialog from "@/components/dashboard/ReviewDialog";
import ProgressBar from "@/components/shared/ProgressBar";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";

import type { EnrolmentItem } from "../types";

type EnrolledCourseRowProps = {
  enrolment: EnrolmentItem;
  showReview?: boolean;
};

export default function EnrolledCourseRow({
  enrolment,
  showReview = false,
}: EnrolledCourseRowProps) {
  const course = enrolment.course;
  const courseTitle = course?.title || "Untitled course";
  const instructorName =
    course?.instructor?.fullName || "RiverPen instructor";
  const progress = Math.round(enrolment.progressPercent || 0);
  const isCompleted = enrolment.status === "COMPLETED";

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-card p-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-bold">{courseTitle}</p>
          <StatusBadge status={enrolment.status} />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {instructorName} · {enrolment.lessonsCompleted || 0} lessons completed
        </p>
        <div className="mt-3 flex items-center gap-3">
          <ProgressBar
            value={enrolment.progressPercent}
            className="max-w-[260px]"
            tone={isCompleted ? "accent" : "primary"}
          />
          <span className="text-xs font-medium text-muted-foreground">
            {progress}%
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {showReview && course && (
          enrolment.hasReviewed ? (
            <span className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground">
              <Check className="h-3.5 w-3.5" />
              Reviewed
            </span>
          ) : (
            <ReviewDialog
              courseId={course.id}
              courseTitle={course.title}
              trigger={
                <Button size="sm" variant="outline">
                  <Star className="mr-1 h-3.5 w-3.5" />
                  Review
                </Button>
              }
            />
          )
        )}

        <Button asChild size="sm">
          <Link href={`/learn/${enrolment.courseId}`}>
            <PlayCircle className="mr-1 h-3.5 w-3.5" />
            {isCompleted ? "Revisit" : "Continue"}
          </Link>
        </Button>
      </div>
    </div>
  );
}
