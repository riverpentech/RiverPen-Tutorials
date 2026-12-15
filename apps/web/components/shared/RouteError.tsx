"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

type RouteErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
  /** Rendered inside the dashboard shell when set by a segment boundary. */
  compact?: boolean;
};

export default function RouteError({ error, reset, compact = false }: RouteErrorProps) {
  useEffect(() => {
    console.error("Route error:", error);
  }, [error]);

  return (
    <div
      role="alert"
      className={
        compact
          ? "surface mx-auto mt-10 flex max-w-xl flex-col items-center px-6 py-12 text-center"
          : "flex min-h-[60vh] items-center justify-center px-4 py-16"
      }
    >
      <div
        className={
          compact
            ? "mb-4 flex size-12 items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/10 text-destructive"
            : "surface mb-6 flex size-14 items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/10 text-destructive"
        }
      >
        <AlertTriangle className="size-6" aria-hidden="true" />
      </div>
      <h1 className="font-heading text-xl font-bold sm:text-2xl">Something went wrong</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        This page could not be loaded. The learning service may be temporarily unavailable — your data is safe.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-[11px] text-muted-foreground/70">Reference: {error.digest}</p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <Button onClick={reset} className="rounded-md">
          <RotateCcw className="mr-1.5 size-3.5" aria-hidden="true" />
          Try again
        </Button>
        <Button asChild variant="outline" className="rounded-md">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}
