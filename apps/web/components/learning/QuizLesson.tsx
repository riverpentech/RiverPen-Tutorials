"use client";

import { useState } from "react";
import { ClipboardList, Loader2 } from "lucide-react";
import AssessmentRunner from "@/components/AssessmentRunner";
import { Button } from "@/components/ui/button";

type QuizLessonProps = {
  assessmentId: string;
  title?: string | null;
};

/**
 * Embedded knowledge check. The assessment runner is only mounted after the
 * learner explicitly starts, so merely viewing the lesson never creates an
 * attempt record.
 */
export default function QuizLesson({ assessmentId, title }: QuizLessonProps) {
  const [started, setStarted] = useState(false);

  if (!started) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/[0.05] p-4">
        <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{title || "Knowledge check"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            This lesson is assessed by a quiz. Your answers are saved as you work and
            graded automatically when you submit.
          </p>
          <Button size="sm" className="mt-3" onClick={() => setStarted(true)}>
            Start quiz
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="hidden h-3.5 w-3.5 animate-spin" />
        <span>Assessment in progress</span>
      </div>
      <AssessmentRunner assessmentId={assessmentId} />
    </div>
  );
}
