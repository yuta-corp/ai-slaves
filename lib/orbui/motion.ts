"use client"

// Vendored from OrbUI (orbui.dev), trimmed to what DotAgent uses: the motion
// tokens and the reduced-motion hook. The full library also ships overlay and
// modal presets built on lib/stagger, which this app does not carry.

import { useReducedMotion } from "motion/react"
import { useMemo, useSyncExternalStore } from "react"

/* ============================================================
   MOTION
   One fixed set of values for every component, taken from Emil
   Kowalski's skills (emil-design-eng, animate, choreograph,
   apple-design, animation-performance, review-animations).
   There are no presets: every component moves the same way.
   The rules for using it are in docs/design-system.md.
   ============================================================ */

type Bezier = readonly [number, number, number, number]
type SpringToken = { visualDuration: number; bounce: number }
/** The five kinds of ambient loop. Drawings with their own timing (orbs, faces, shaders) use `tempo` instead. */
export type LoopKind = "ping" | "shimmer" | "spin" | "breathe" | "blink"

export type MotionSpec = {
  ease: { out: Bezier; inOut: Bezier; drawer: Bezier }
  duration: { fast: number; base: number; slow: number; slower: number }
  spring: {
    micro: SpringToken
    base: SpringToken
    layout: SpringToken
    emphasis: SpringToken
    elastic: SpringToken
  }
  distance: { sm: number; md: number; lg: number }
  blur: number
  scaleFrom: number
  overlay: {
    distance: number
    blur: number
    in: number
    out: number
    rowStep: number
  }
  menu: { distance: number; blur: number; in: number; out: number }
  pressScale: number
  pressRow: number
  stagger: number
  loop: number
  loops: Record<LoopKind, { duration: number; ease: "linear" | EaseRole }>
  moments: {
    cursorClick: number
    highlightFade: { duration: number; delay: number }
  }
  stretch: number
  rubberBand: number
  tempo: number
}

export const motionSpec: MotionSpec = {
  ease: {
    /** Entering and exiting. Strong ease-orb-out: starts fast, feels responsive. Never ease-in on UI. */
    out: [0.23, 1, 0.32, 1],
    /** Moving or morphing something already on screen. */
    inOut: [0.77, 0, 0.175, 1],
    /** Drawers and sheets (iOS-like). */
    drawer: [0.32, 0.72, 0, 1],
  },
  /** Seconds. UI stays under 300ms; `slower` is only for modals, drawers and sheets. */
  duration: { fast: 0.15, base: 0.2, slow: 0.25, slower: 0.4 },
  /** Critically damped by default (bounce 0). Bounce only after a gesture that carried momentum. */
  spring: {
    /** Toggles, icons, presses */
    micro: { visualDuration: 0.2, bounce: 0 },
    /** Entrances and exits */
    base: { visualDuration: 0.3, bounce: 0 },
    /** Size and position changes */
    layout: { visualDuration: 0.35, bounce: 0 },
    /** Success states, rare moments */
    emphasis: { visualDuration: 0.4, bounce: 0.1 },
    /** Drag release, flicks: the only place bounce belongs */
    elastic: { visualDuration: 0.4, bounce: 0.2 },
  },
  /** Travel in px for enter and exit. */
  distance: { sm: 4, md: 8, lg: 12 },
  /** Blur in px while a crossfade is in flight. Subtle; never a resting state. */
  blur: 2,
  /** Never scale from 0. Modals and anything entering on its own. */
  scaleFrom: 0.95,
  /**
   * Modals and dialogs: fade in sharpening from a blur while rising `distance` px, and leave the same way,
   * quicker; their rows then load one by one, `rowStep` apart (src/lib/stagger.ts). Seconds.
   * The blur is only ever in motion, never at rest.
   */
  overlay: { distance: 20, blur: 8, in: 0.3, out: 0.2, rowStep: 0.04 },
  /**
   * Dropdowns, menus, popovers and tooltips: opened tens of times a day, so quicker and closer than a modal
   * (150–250ms budget). They grow from the corner touching their trigger; their rows arrive with them.
   */
  menu: { distance: 8, blur: 2, in: 0.2, out: 0.15 },
  /** Pressed scale for anything pressable (CSS: `orb-press`, `--orb-motion-press-scale`). */
  pressScale: 0.97,
  /** Pressed scale for wide rows, so a whole row doesn't visibly shrink (CSS: `orb-press-row`). */
  pressRow: 0.99,
  /** Seconds between staggered items (30–80ms; total under ~300ms). */
  stagger: 0.05,
  /** Seconds per cycle of a small ambient loop, such as typing dots (same as `loops.breathe`). */
  loop: 1.2,
  /**
   * Ambient loops, so two of the same kind on one screen move together.
   * ping: a ring growing and fading off a live dot · shimmer: a sheen sweeping a bar or card ·
   * spin: a loading arc · breathe: an opacity pulse on something waiting · blink: a text caret.
   * Constant motion is linear; pulses ease.
   */
  loops: {
    ping: { duration: 1.4, ease: "out" },
    shimmer: { duration: 1.6, ease: "linear" },
    spin: { duration: 0.8, ease: "linear" },
    breathe: { duration: 1.2, ease: "inOut" },
    blink: { duration: 0.5, ease: "linear" },
  },
  /**
   * One-off moments that explain something, so they run longer than UI feedback. Seconds.
   * cursorClick: an agent's click ripple, long enough to read as "it clicked here" ·
   * highlightFade: a just-applied text highlight fading out, after a short hold.
   */
  moments: { cursorClick: 1.1, highlightFade: { duration: 0.9, delay: 0.5 } },
  /** Squash & stretch is off: shapes stay rigid. */
  stretch: 0,
  /** How far a drag follows past its limits, 0–1 (friction, not a wall). */
  rubberBand: 0.15,
  /**
   * Speed of ambient animation (orbs, dot and line agent states, shaders):
   * 1 is real time. Below 1 keeps loops calm and readable.
   */
  tempo: 0.7,
}
export type MenuFrom = `${"top" | "bottom"} ${"left" | "right" | "center"}`
export type SpringRole = keyof MotionSpec["spring"]
export type DurationRole = keyof MotionSpec["duration"]
export type EaseRole = keyof MotionSpec["ease"]

/* ── The hook every component uses ───────────────────────── */

// Match the server markup during hydration. Motion supplies the client preference.
const subscribeHydration = () => () => {}
const serverMotion = () => false

export function useMotion() {
  const preference = useReducedMotion()
  const reduce = useSyncExternalStore(
    subscribeHydration,
    () => preference ?? false,
    serverMotion
  )

  return useMemo(() => ({ spec: motionSpec, scale: 1, reduce }), [reduce])
}
