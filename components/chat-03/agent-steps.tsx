"use client"

import {
  AgentChatProgress,
  type AgentChatStep,
} from "@/components/ui/agent-chat"
import type { AgentStep } from "@/lib/agent-types"

// The calls the agent made while it answered: the user sees what ran, what
// was refused and what waits for a confirmation.
export function AgentSteps({ steps }: { steps: AgentStep[] }) {
  if (steps.length === 0) {
    return null
  }
  const rows: AgentChatStep[] = steps.map((step, index) => ({
    id: `${step.action}-${index}`,
    label: step.action,
    detail: step.detail || step.connector,
    status:
      step.status === "done"
        ? "complete"
        : step.status === "pending"
          ? "current"
          : "error",
  }))

  return <AgentChatProgress steps={rows} />
}
