"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { motionDuration, motionEaseOut, reducedDuration } from "@/lib/motion";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Meteors } from "./ui/meteors";

export function Hero({ navbar }: { navbar: ReactNode }) {
  const prefersReducedMotion = useReducedMotion();
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: prefersReducedMotion ? 0 : 0.1,
        delayChildren: prefersReducedMotion ? 0 : 0.08,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: prefersReducedMotion ? 0 : 18 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: reducedDuration(prefersReducedMotion, motionDuration.hero),
        ease: motionEaseOut,
      },
    },
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col overflow-x-clip">
      <Meteors />
      {navbar}

      <main className="flex w-full flex-1 items-center px-6 py-10 sm:px-10 lg:px-16 xl:px-24">        <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12 xl:gap-16">
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col items-start gap-6 xl:gap-7"
          >
            <motion.h1
              variants={itemVariants}
              className="font-bold leading-[1.04] tracking-tight text-[clamp(3.75rem,7vw,7.5rem)]"
            >
              Learn With
              <br />
              Intent.
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className="max-w-xl text-base leading-relaxed text-foreground/80 sm:text-lg xl:text-xl"
            >
              Structured courses, built for people who want to walk away with a
              skill.
            </motion.p>

            <motion.div variants={itemVariants} className="pt-2">
              <motion.div
                whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              >
                <Link
                  href="/courses"
                  className="group inline-flex items-center gap-2.5 rounded-lg bg-brand-blue hover:bg-brand-blue/90 text-primary-foreground font-semibold text-base px-6 py-3.5 glow-blue transition-colors duration-200 "
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>

          <motion.div
            initial={{
              opacity: 0,
              y: prefersReducedMotion ? 0 : 24,
              scale: prefersReducedMotion ? 1 : 0.96,
            }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{
              duration: reducedDuration(prefersReducedMotion, motionDuration.emphasis),
              delay: prefersReducedMotion ? 0 : 0.18,
              ease: motionEaseOut,
            }}
            className="flex justify-center lg:justify-end"
          >
            <div className="relative w-full max-w-[64rem]">
              <video
                src="/mac.webm"
                autoPlay={!prefersReducedMotion}
                muted
                playsInline
                preload={prefersReducedMotion ? "none" : "metadata"}
                aria-label="Animated laptop showcasing RiverPen interactive learning"
                className="w-full h-auto rounded-2xl object-contain"
              />
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
}
