"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { toast } from "sonner";

import { submitCourseReviewAction } from "@/app/(protected)/my-courses/actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type ReviewDialogProps = {
  courseId: string;
  courseTitle: string;
  trigger: ReactNode;
};

export default function ReviewDialog({
  courseId,
  courseTitle,
  trigger,
}: ReviewDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleSubmit() {
    startTransition(async () => {
      try {
        const result = await submitCourseReviewAction({
          courseId,
          rating,
          title,
          body,
        });

        if ("message" in result) {
          toast.error(result.message);
          return;
        }

        toast.success("Thanks — your review is published.");
        setOpen(false);
        setRating(5);
        setTitle("");
        setBody("");
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Your review could not be saved.",
        );
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">
            Review &ldquo;{courseTitle}&rdquo;
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Your rating
            </p>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  aria-label={`${value} stars`}
                  className="rounded-sm p-0.5 transition-transform hover:scale-105"
                >
                  <Star
                    className={
                      value <= rating
                        ? "h-7 w-7 fill-amber-400 text-amber-400"
                        : "h-7 w-7 fill-transparent text-border"
                    }
                  />
                </button>
              ))}
            </div>
          </div>
          <Input
            placeholder="Review headline (optional)"
            value={title}
            maxLength={140}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Textarea
            rows={4}
            placeholder="What worked, what didn't, and what you can now do."
            value={body}
            maxLength={3000}
            onChange={(event) => setBody(event.target.value)}
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isPending}>
            {isPending ? "Publishing…" : "Publish review"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
