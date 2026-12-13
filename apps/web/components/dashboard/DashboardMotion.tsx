"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

const easeOutExpo = [0.22, 1, 0.36, 1] as const;

export function DashboardStagger({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: prefersReducedMotion ? 0 : 0.055,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function DashboardItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 10 },
        visible: {
          opacity: 1,
          y: 0,
          transition: {
            duration: prefersReducedMotion ? 0 : 0.38,
            ease: easeOutExpo,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedProgress({ value }: { value: number }) {
  const prefersReducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));

  return (
    <div
      aria-label={`${clamped}% complete`}
      className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        initial={{ width: prefersReducedMotion ? `${clamped}%` : "0%" }}
        animate={{ width: `${clamped}%` }}
        transition={{
          duration: prefersReducedMotion ? 0 : 0.65,
          ease: easeOutExpo,
          delay: 0.15,
        }}
        className="h-full rounded-full bg-brand-blue"
      />
    </div>
  );
}