"use client"

import { AgentState, type AgentStatus } from "@/components/ui/agent-state"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Persona, type PersonaState } from "@/components/chat-03/persona"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  status: AgentStatus
  label: string
  description?: string
  model: string
}

// The conversation status wears the particle face of the agent.
function personaFor(status: AgentStatus): PersonaState {
  switch (status) {
    case "thinking":
      return "thinking"
    case "working":
      return "streaming"
    case "needs-input":
      return "listening"
    case "error":
      return "error"
    case "complete":
      return "idle"
    default:
      return "idle"
  }
}

export function AgentPanel({
  open,
  onOpenChange,
  status,
  label,
  description,
  model,
}: Props) {
  const state = personaFor(status)

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent
        className="agent-chat w-full gap-0 border-l border-chat-line bg-chat-canvas p-0 sm:max-w-md"
        side="right"
      >
        <SheetHeader className="border-b border-chat-line/80 px-6 py-5">
          <SheetTitle className="font-display text-[20px]/6 font-semibold tracking-[-0.02em]">
            Your agent
          </SheetTitle>
          <SheetDescription className="text-[13px]/5 text-chat-soft-ink">
            A presence that follows the conversation. The model stays {model}.
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-6">
          <Persona
            className="h-[320px] w-full shadow-[var(--chat-shadow)]"
            state={state}
          />
          <AgentState
            aria-live="off"
            className="justify-center text-center [&_.v-agent-state__description]:mx-auto"
            description={description}
            label={label}
            size="lg"
            status={status}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}
