'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion } from "motion/react";
import { motionDuration, motionEaseOut, reducedDuration } from "@/lib/motion";
import { ModeToggle } from '../ModeToggle';
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface NavbarClientProps {
  authenticated: boolean;
}

export function NavbarClient({ authenticated }: NavbarClientProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.header
      initial={{ opacity: 0, y: prefersReducedMotion ? 0 : -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedDuration(prefersReducedMotion, motionDuration.entrance), ease: motionEaseOut }}
      className="mx-auto flex w-full max-w-[90rem] items-center justify-between px-5 py-6 sm:px-8 lg:px-12 xl:px-16"
    >
      <Link href="/" className="flex items-center gap-3 group ">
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
          className=" hover:text-brand-blue transition-colors duration-200"
        >
          Courses
        </Link>
        <Link
          href="/about"
          className=" hover:text-brand-blue transition-colors duration-200"
        >
          About
        </Link>
      </nav>

      <div className="flex items-center gap-3">
        <ModeToggle />
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" size="icon" className="md:hidden" aria-label="Open main menu">
              <Menu aria-hidden="true" />
            </Button>
          </DialogTrigger>
          <DialogContent className="!top-0 !left-auto !right-0 !h-dvh !max-w-[min(22rem,90vw)] !translate-x-0 !translate-y-0 !rounded-l-2xl !rounded-r-none !p-6 data-open:slide-in-from-right data-closed:slide-out-to-right">
            <DialogHeader>
              <DialogTitle className="text-left font-heading">RiverPen Tutorials</DialogTitle>
            </DialogHeader>
            <nav aria-label="Mobile primary" className="mt-6 grid gap-2">
              {[
                ["Courses", "/courses"],
                ["About", "/about"],
                [authenticated ? "Workspace" : "Sign in", authenticated ? "/dashboard" : "/signin"],
              ].map(([label, href]) => (
                <DialogClose asChild key={href}>
                  <Link href={href} className="rounded-lg px-3 py-3 text-base font-semibold transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {label}
                  </Link>
                </DialogClose>
              ))}
            </nav>
          </DialogContent>
        </Dialog>
        <motion.div
          whileHover={prefersReducedMotion ? undefined : { scale: 1.03 }}
          whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        >
          {authenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center rounded-lg bg-brand-blue hover:bg-brand-blue-soft text-primary-foreground text-sm sm:text-base font-semibold px-5 py-2.5 glow-blue transition-colors duration-200 "
            >
              Workspace
            </Link>
          ) : (
            <Link
              href="/signin"
              className="inline-flex items-center justify-center rounded-lg bg-brand-blue hover:bg-brand-blue-soft text-primary-foreground text-sm sm:text-base font-semibold px-5 py-2.5 glow-blue transition-colors duration-200 "
            >
              Sign In
            </Link>
          )}
        </motion.div>
      </div>
    </motion.header>
  );
}
