"use client"

import * as React from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

const presets = {
  fade: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
  },
  rise: {
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -6 },
  },
  scale: {
    initial: { opacity: 0, scale: 0.96 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.98 },
  },
} as const

export type PresencePreset = keyof typeof presets

const ease = [0.2, 0.8, 0.2, 1] as const

/** Wraps conditional thread content so arrivals and departures feel soft. */
export function MotionPresence({ children }: { children: React.ReactNode }) {
  return <AnimatePresence initial={false}>{children}</AnimatePresence>
}

/** A surface that fades, rises or scales into place. Respects reduced motion. */
export function MotionSurface({
  preset = "fade",
  className,
  children,
  style,
  ...props
}: Omit<
  React.ComponentProps<typeof motion.div>,
  "initial" | "animate" | "exit"
> & {
  preset?: PresencePreset
}) {
  const reduced = useReducedMotion()
  const variant = presets[preset]

  return (
    <motion.div
      initial={reduced ? false : variant.initial}
      animate={variant.animate}
      exit={variant.exit}
      transition={reduced ? { duration: 0 } : { duration: 0.34, ease }}
      className={className}
      style={style}
      {...props}
    >
      {children}
    </motion.div>
  )
}
