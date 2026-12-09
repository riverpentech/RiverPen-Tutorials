"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Navabar from "./home/Nav";

const easeOutExpo = [0.22, 1, 0.36, 1] as const;

export function Hero() {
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
        duration: prefersReducedMotion ? 0 : 0.55,
        ease: easeOutExpo,
      },
    },
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col overflow-x-clip">
      <Navabar />

      {/* Main Hero */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-6 sm:px-10 py-10 sm:py-16 lg:py-20 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Copy & CTA */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-5 flex flex-col items-start gap-6"
          >
            <motion.h1
              variants={itemVariants}
              className="text-5xl sm:text-6xl lg:text-[4.25rem] font-bold tracking-tight leading-[1.06]"
            >
              Learn With
              <br />
              Intent.
            </motion.h1>

            <motion.p
              variants={itemVariants}
              className="text-base sm:text-lg text-foreground/80 max-w-md leading-relaxed"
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
                  className="group inline-flex items-center gap-2.5 rounded-lg bg-brand-amber hover:bg-brand-gold text-white font-semibold text-base px-6 py-3.5 glow-amber transition-colors duration-200"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
              </motion.div>
            </motion.div>
          </motion.div>

          {/* Right Animated Mac Video */}
          <motion.div
            initial={{
              opacity: 0,
              y: prefersReducedMotion ? 0 : 24,
              scale: prefersReducedMotion ? 1 : 0.96,
            }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.7,
              delay: prefersReducedMotion ? 0 : 0.18,
              ease: easeOutExpo,
            }}
            className="lg:col-span-7 flex justify-center lg:justify-end"
          >
            <div className="relative w-full max-w-4xl lg:scale-110 lg:origin-right">
              <video
                src="/mac.webm"
                autoPlay
                muted
                playsInline
                preload="auto"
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
