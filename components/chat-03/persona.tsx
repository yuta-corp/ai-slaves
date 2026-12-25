"use client"

import {
  ParticleAgent,
  type ParticleAgentState,
} from "@/components/ui/particle-agent"
import { cn } from "@/lib/utils"

// The states of the assistant: the particle figure waits, listens, thinks,
// speaks and sleeps. The engine owns the drawing; this wrapper just frames it.
export type PersonaState = ParticleAgentState

type Props = {
  state?: PersonaState
  /** Loudness 0..1, used when the state is "voice". */
  level?: number
  className?: string
}

// The presence of the assistant: a bust of particles drawn in WebGL. It fills
// about 80% of its height; give it a size with className.
export function Persona({ state = "idle", level, className }: Props) {
  return (
    <ParticleAgent
      className={cn("overflow-hidden rounded-3xl", className)}
      level={level}
      state={state}
    />
  )
}
