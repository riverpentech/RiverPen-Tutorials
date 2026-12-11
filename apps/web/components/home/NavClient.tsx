'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ModeToggle } from '../ModeToggle';

export const easeOutExpo = [0.22, 1, 0.36, 1] as const;

interface NavbarClientProps {
  authenticated: boolean;
}

export function NavbarClient({ authenticated }: NavbarClientProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.header
      initial={{ opacity: 0, y: prefersReducedMotion ? 0 : -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.45, ease: easeOutExpo }}
      className="mx-auto flex w-full max-w-[90rem] items-center justify-between px-5 py-6 sm:px-8 lg:px-12 xl:px-16"
    >
      <Link href="/" className="flex items-center gap-3 group cursor-none">
        <Image
          src="/rt-logo.png"
          alt="RiverPen Tutorials logo"
          width={48}
          height={48}
          priority
          className="h-11 w-11 sm:h-12 sm:w-12 object-contain transition-transform duration-300 group-hover:scale-105"
        />
        <div className="flex flex-col leading-none">
          <span className="text-xl sm:text-2xl font-bold tracking-tight text-brand-blue-soft">
            RiverPen
          </span>
          <span className="text-sm sm:text-base font-semibold text-brand-amber">
            Tutorials
          </span>
        </div>
      </Link>

      <nav
        aria-label="Primary"
        className="hidden md:flex items-center gap-12 text-sm font-medium text-foreground/85"
      >
        <Link
          href="/courses"
          className="cursor-none hover:text-brand-blue transition-colors duration-200"
        >
          Courses
        </Link>
        <Link
          href="/about"
          className="cursor-none hover:text-brand-blue transition-colors duration-200"
        >
          About
        </Link>
      </nav>

      <div className="flex items-center gap-3">
        <ModeToggle />
        <motion.div
          whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        >
          {authenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-lg bg-brand-blue hover:bg-brand-blue-soft text-white text-sm sm:text-base font-semibold px-5 py-2.5 glow-blue transition-colors duration-200 cursor-none"
            >
              Workspace
            </Link>
          ) : (
            <Link
              href="/signin"
              className="inline-flex items-center justify-center rounded-lg bg-brand-blue hover:bg-brand-blue-soft text-white text-sm sm:text-base font-semibold px-5 py-2.5 glow-blue transition-colors duration-200 coursor-none"
            >
              Sign In
            </Link>
          )}
        </motion.div>
      </div>
    </motion.header>
  );
}