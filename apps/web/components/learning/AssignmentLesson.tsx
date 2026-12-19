"use client";

import { CalendarClock, ClipboardList } from "lucide-react";
import SubmitAssignmentDialog from "@/components/dashboard/SubmitAssignmentDialog";
import { Button } from "@/components/ui/button";

type AssignmentLessonProps = {
  assignment: {
    id: string;
    title?: string | null;
    instructions?: string | null;
    description?: string | null;
    dueAt?: string | null;
    due_at?: string | null;
    maxMarks?: number | null;
    max_marks?: number | null;
    allowedFileTypes?: unknown;
    allowed_file_types?: unknown;
  };
};

function allowedTypes(value: unknown): string {
  if (Array.isArray(value)) return value.filter(Boolean).join(", ");
  return typeof value === "string" ? value : "";
}

/** Embedded assignment card with the existing submission flow. */
export default function AssignmentLesson({ assignment }: AssignmentLessonProps) {
  const instructions = assignment.instructions || assignment.description || "";
  const dueAt = assignment.dueAt || assignment.due_at || null;
  const maxMarks = assignment.maxMarks ?? assignment.max_marks ?? null;
  const fileTypes = allowedTypes(assignment.allowedFileTypes ?? assignment.allowed_file_types);

  const dialogAssignment = {
    id: assignment.id,
    title: assignment.title || "Assignment",
    instructions,
    allowed_file_types: fileTypes,
  };

  return (
    <div className="rounded-xl border border-primary/30 bg-primary/[0.05] p-4">
      <div className="flex items-start gap-3">
        <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{assignment.title || "Assignment"}</p>
          {instructions ? (
            <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{instructions}</p>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {dueAt ? (
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="h-3.5 w-3.5" />
                Due {new Date(dueAt).toLocaleDateString()}
              </span>
            ) : null}
            {maxMarks ? <span>{maxMarks} marks</span> : null}
            {fileTypes ? <span>Files: {fileTypes}</span> : null}
          </div>
          <SubmitAssignmentDialog
            assignment={dialogAssignment}
            trigger={
              <Button size="sm" className="mt-3">
                Submit work
              </Button>
            }
          />
        </div>
      </div>
    </div>
  );
}
