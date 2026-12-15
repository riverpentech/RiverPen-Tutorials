"use client"

import React from "react"
import { useReducedMotion } from "motion/react"

import { cn } from "@/lib/utils"

interface MeteorsProps {
  number?: number
  minDelay?: number
  maxDelay?: number
  minDuration?: number
  maxDuration?: number
  angle?: number
  className?: string
}

export const Meteors = ({
  number = 20,
  minDelay = 0.2,
  maxDelay = 1.2,
  minDuration = 2,
  maxDuration = 10,
  angle = 215,
  className,
}: MeteorsProps) => {
  const reducedMotion = useReducedMotion()

  const meteorStyles = Array.from({ length: number }, (_, index) => ({
      "--angle": -angle + "deg",
      top: "-5%",
      left: `${(index * 37) % 100}%`,
      animationDelay: `${minDelay + (((index * 17) % 100) / 100) * (maxDelay - minDelay)}s`,
      animationDuration: `${minDuration + (((index * 29) % 100) / 100) * (maxDuration - minDuration)}s`,
    } as React.CSSProperties))

  if (reducedMotion) {
    return null
  }

  return (
    <>
      {[...meteorStyles].map((style, idx) => (
        // Meteor Head
        <span
          key={idx}
          style={{ ...style }}
          className={cn(
            "animate-meteor pointer-events-none absolute size-0.5 rotate-(--angle) rounded-full bg-zinc-500 shadow-[0_0_0_1px_#ffffff10]",
            className
          )}
        >
          {/* Meteor Tail */}
          <div className="pointer-events-none absolute top-1/2 -z-10 h-px w-12.5 -translate-y-1/2 bg-linear-to-r from-zinc-500 to-transparent" />
        </span>
      ))}
    </>
  )
}
