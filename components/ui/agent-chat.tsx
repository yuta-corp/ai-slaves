"use client"

import * as React from "react"
import { IconAlertCircle, IconCheck, IconLoader } from "@tabler/icons-react"

import { AgentState, type AgentStatus } from "@/components/ui/agent-state"
import { cn } from "@/lib/utils"

export type AgentChatStepStatus = "pending" | "current" | "complete" | "error"

export type AgentChatStep = {
  id: string
  label: string
  detail?: string
  status: AgentChatStepStatus
}

type HeaderProps = {
  title: string
  description?: string
  status?: AgentStatus
  statusLabel?: string
  statusDescription?: string
  onStatusClick?: () => void
  leading?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}

/** The quiet top bar: title, model line, the living status and the tools. */
export function AgentChatHeader({
  title,
  description,
  status = "idle",
  statusLabel,
  statusDescription,
  onStatusClick,
  leading,
  actions,
  className,
}: HeaderProps) {
  const state = (
    <AgentState
      className="rounded-2xl px-2 py-1 transition-colors [&_.v-agent-state__copy]:min-w-0 [&_.v-agent-state__label]:whitespace-nowrap"
      description={statusDescription}
      label={statusLabel}
      size="sm"
      status={status}
    />
  )

  return (
    <header
      data-slot="agent-chat-header"
      className={cn(
        "relative z-10 flex shrink-0 items-center gap-3 border-b border-chat-line/80 bg-chat-canvas/85 px-3 py-2 backdrop-blur-md sm:px-5",
        className
      )}
    >
      {leading}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h1 className="truncate font-display text-[17px]/6 font-semibold tracking-[-0.02em] text-chat-ink">
          {title}
        </h1>
        {description && (
          <p className="truncate text-[12px]/4.5 text-chat-soft-ink">
            {description}
          </p>
        )}
      </div>
      <span
        aria-atomic="true"
        aria-live="polite"
        className="sr-only"
        role="status"
      >
        {statusLabel ?? status}
        {statusDescription ? ` — ${statusDescription}` : ""}
      </span>
      <div className="hidden shrink-0 items-center lg:flex">
        {onStatusClick ? (
          <button
            aria-label={`Agent status: ${statusLabel ?? status}. Open the agent panel`}
            className="rounded-2xl transition-colors outline-none hover:bg-chat-beige/70 focus-visible:ring-3 focus-visible:ring-chat-brand/40"
            onClick={onStatusClick}
            title="Open the agent panel"
            type="button"
          >
            <span aria-hidden="true">{state}</span>
          </button>
        ) : (
          <span aria-hidden="true">{state}</span>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
      )}
    </header>
  )
}

type MessageProps = {
  from?: "user" | "agent"
  author?: string
  meta?: string
  actions?: React.ReactNode
  className?: string
  children: React.ReactNode
}

/** One turn: the user speaks in a soft beige bubble, the agent on paper. */
export function AgentChatMessage({
  from = "agent",
  author,
  meta,
  actions,
  className,
  children,
}: MessageProps) {
  if (from === "user") {
    return (
      <div
        className={cn("flex min-w-0 flex-col items-end gap-1.5", className)}
        data-slot="agent-chat-message"
        data-from="user"
      >
        <div className="max-w-[86%] rounded-[20px] rounded-br-md bg-chat-beige px-4 py-2.5 text-[15px]/6.5 wrap-break-word text-chat-ink shadow-[0_1px_0_rgb(17_17_17/0.04)]">
          {children}
        </div>
        {actions && (
          <div className="flex items-center gap-0.5 pr-1">{actions}</div>
        )}
      </div>
    )
  }

  return (
    <div
      className={cn("flex w-full min-w-0 flex-col gap-2.5", className)}
      data-slot="agent-chat-message"
      data-from="agent"
    >
      {(author || meta) && (
        <div className="flex items-baseline gap-2">
          {author && (
            <span className="font-display text-[13px]/5 font-semibold tracking-[-0.01em] text-chat-ink">
              {author}
            </span>
          )}
          {meta && (
            <span className="text-[11.5px]/4 text-chat-soft-ink/80">
              {meta}
            </span>
          )}
        </div>
      )}
      <div className="min-w-0 text-[15px]/6.75 text-chat-ink">{children}</div>
      {actions && <div className="flex items-center gap-0.5">{actions}</div>}
    </div>
  )
}

/** The calls made while answering, laid out like a quiet checklist. */
export function AgentChatProgress({
  steps,
  className,
}: {
  steps: AgentChatStep[]
  className?: string
}) {
  return (
    <ol
      className={cn(
        "flex w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-chat-line/90 bg-chat-paper/70",
        className
      )}
      data-slot="agent-chat-progress"
    >
      {steps.map((step) => (
        <li
          className="flex min-w-0 items-center gap-3 border-b border-chat-line/60 px-3.5 py-2.5 last:border-b-0"
          key={step.id}
        >
          <span
            aria-hidden
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full border",
              step.status === "complete" &&
                "border-chat-olive/35 bg-chat-olive/15 text-[#525d3d] dark:text-chat-olive",
              step.status === "current" &&
                "border-chat-blue/40 bg-chat-blue/15 text-[#4b5d74] dark:text-chat-blue",
              step.status === "error" &&
                "border-chat-danger/30 bg-chat-danger/10 text-chat-danger",
              step.status === "pending" &&
                "border-chat-line bg-chat-soft text-chat-soft-ink/50"
            )}
          >
            {step.status === "complete" ? (
              <IconCheck className="size-3" stroke={2.4} />
            ) : step.status === "current" ? (
              <IconLoader
                className="size-3 animate-spin motion-reduce:animate-none"
                stroke={2.2}
              />
            ) : step.status === "error" ? (
              <IconAlertCircle className="size-3" stroke={2.2} />
            ) : (
              <span className="size-1.5 rounded-full bg-current" />
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span
              className={cn(
                "truncate text-[13.5px]/5 font-medium",
                step.status === "pending"
                  ? "text-chat-soft-ink/70"
                  : "text-chat-ink"
              )}
            >
              {step.label}
            </span>
            {step.detail && (
              <span className="truncate text-[12px]/4.5 text-chat-soft-ink">
                {step.detail}
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  )
}
