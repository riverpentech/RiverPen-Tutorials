"use client";

import { useEffect, useRef } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

export default function MathBlock({ latex }: { latex?: unknown }) {
  const ref = useRef<HTMLSpanElement>(null);
  const source = typeof latex === "string" ? latex : "";

  useEffect(() => {
    if (!ref.current) return;
    try {
      katex.render(source, ref.current, {
        displayMode: true,
        throwOnError: false,
        strict: "ignore",
      });
    } catch {
      if (ref.current) ref.current.textContent = source;
    }
  }, [source]);

  if (!source.trim()) {
    return (
      <div className="my-4 rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
        Empty equation
      </div>
    );
  }

  return (
    <div className="lesson-math my-5 overflow-x-auto rounded-xl border border-border/70 bg-muted/30 px-4 py-5 text-center">
      <span ref={ref} />
    </div>
  );
}
