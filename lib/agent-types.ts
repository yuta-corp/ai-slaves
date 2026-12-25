import type { ActionSummary } from "@/lib/connectors/types"

// The trace of an answer: the calls the agent made while it worked.
export type AgentStep = {
  action: string
  connector: string
  status: "done" | "blocked" | "pending" | "failed"
  detail: string
}

// The action that waits for the confirmation of the user.
export type AgentPending = {
  tool: string
  summary: ActionSummary
  arguments: unknown
}
