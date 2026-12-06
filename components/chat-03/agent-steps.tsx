"use client"

import { IconAlertCircle, IconCheck, IconLoader } from "@tabler/icons-react"

import type { AgentStep } from "@/lib/agent-types"
import { cn } from "@/lib/utils"

// The calls the agent made while it answered: the user sees what ran, what
// was refused and what waits for a confirmation.
export function AgentSteps({ steps }: { steps: AgentStep[] }) {
  if (steps.length === 0) {
    return null
  }
  return (
    <ul className="flex flex-col gap-1 rounded-lg bg-muted/50 px-3 py-2 text-[12px]/4 text-muted-foreground">
      {steps.map((step, index) => (
        <li className="flex items-center gap-2" key={`${step.action}-${index}`}>
          {step.status === "done" ? (
            <IconCheck
              className="size-3.5 shrink-0 text-primary"
              stroke={2.2}
            />
          ) : step.status === "pending" ? (
            <IconLoader className="size-3.5 shrink-0 text-primary" stroke={2} />
          ) : (
            <IconAlertCircle
              className={cn(
                "size-3.5 shrink-0",
                step.status === "blocked"
                  ? "text-destructive"
                  : "text-destructive"
              )}
              stroke={2}
            />
          )}
          <span className="font-mono text-[11px]">{step.action}</span>
          <span className="truncate">{step.detail}</span>
        </li>
      ))}
    </ul>
  )
}
