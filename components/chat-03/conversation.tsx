"use client"

import {
  IconAlertCircle,
  IconArrowUpRight,
  IconBrain,
  IconCopy,
  IconPencil,
  IconRefresh,
} from "@tabler/icons-react"
import type { ActionEvent } from "@openuidev/react-lang"
import React, { Fragment, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import { Spinner } from "@/components/ui/spinner"
import { AgentState, type AgentStatus } from "@/components/ui/agent-state"
import { AgentChatMessage } from "@/components/ui/agent-chat"
import { MotionPresence, MotionSurface } from "@/components/ui/presence"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { OpenUIMessage } from "@/components/chat-03/openui-message"
import { AgentSteps } from "@/components/chat-03/agent-steps"
import { WebSources } from "@/components/chat-03/web-sources"
import { SpeakButton } from "@/components/chat-03/speak-button"
import {
  ConfirmationCard,
  type ActionResolution,
} from "@/components/chat-03/confirmation-card"
import type { AgentStep } from "@/lib/agent-types"
import type { ActionSummary } from "@/lib/connectors/types"
import type { WebSource } from "@/lib/tavily"
import { cn } from "@/lib/utils"

export type Turn = {
  id: string
  role: "user" | "assistant"
  text: string
  /** Id of the persisted message, used to regenerate or replace it. */
  messageId?: string
  reasoning?: string
  thought?: number
  streaming?: boolean
  error?: boolean
  day?: Thread["group"]
  /** The calls the agent made while it answered. */
  steps?: AgentStep[]
  /** The pages the web search gave the model for this answer. */
  sources?: WebSource[]
  /** The action that waits for the confirmation of the user. */
  pending?: {
    id: string
    tool: string
    summary: ActionSummary
  }
}

export type Thread = {
  id: string
  title: string
  preview: string
  updated: string
  group: "today" | "yesterday" | "week"
  pinned?: boolean
  archived?: boolean
  /** False for a conversation shared with this browser by somebody else. */
  owned?: boolean
  turns: Turn[]
}

const easeOut = "ease-[cubic-bezier(0.23,1,0.32,1)]"
const press = `${easeOut} transition-[scale,background-color,color] duration-150 active:scale-[0.96] motion-reduce:active:scale-100`
const enter = `${easeOut} fade-in slide-in-from-bottom-1 motion-reduce:slide-in-from-bottom-0 animate-in duration-200`

const suggestions = [
  "Help me think through a decision",
  "Draft a clear update for the team",
  "Search the web for something fresh",
]

/** What the agent is doing right now, shown in the header and the panel. */
export function chatStatus(thread: Thread | null): {
  status: AgentStatus
  label: string
  description?: string
} {
  if (!thread) {
    return {
      status: "idle",
      label: "Ready when you are",
      description: "Ask anything, or pick up a thread.",
    }
  }
  const live = thread.turns.find((t) => t.streaming)
  const pending = [...thread.turns].reverse().find((t) => t.pending)
  if (live) {
    if (live.text || (live.steps && live.steps.length > 0)) {
      return {
        status: "working",
        label: "Writing",
        description: "Shaping the answer.",
      }
    }
    return {
      status: "thinking",
      label: "Thinking",
      description: "Reading the request.",
    }
  }
  const last = thread.turns[thread.turns.length - 1]
  if (last?.error) {
    return {
      status: "error",
      label: "Needs attention",
      description: "The answer was interrupted.",
    }
  }
  if (pending) {
    return {
      status: "needs-input",
      label: "Your decision",
      description: "An action waits for your confirmation.",
    }
  }
  if (last?.role === "assistant" && last.text) {
    return {
      status: "complete",
      label: "Answer ready",
      description: "Ask a follow-up whenever you are ready.",
    }
  }
  return {
    status: "idle",
    label: "Ready when you are",
    description: "Ask anything, or pick up a thread.",
  }
}

type Props = {
  thread: Thread | null
  recent: Thread[]
  altModel: string
  onOpen: (id: string) => void
  onEdit: (turn: Turn) => void
  onRetry: (turnId: string, model?: string) => void
  /** Start a question from a suggestion in the welcome surface. */
  onSuggest?: (text: string) => void
  /** A click in a generated answer: the chat turns it into a new question. */
  onAction?: (event: ActionEvent) => void
  /** The user confirmed, modified or cancelled an action. */
  onActionResolved?: (result: ActionResolution) => void
}

export function Conversation({
  thread,
  recent,
  altModel,
  onOpen,
  onEdit,
  onRetry,
  onSuggest,
  onAction,
  onActionResolved,
}: Props) {
  if (!thread) {
    return (
      <div className="flex min-h-0 grow items-center justify-center overflow-y-auto px-5 py-10">
        <MotionPresence>
          <MotionSurface
            className="flex w-full max-w-xl flex-col items-center gap-8 text-center"
            key="welcome"
            preset="fade"
          >
            <div className="flex flex-col items-center gap-3">
              <span className="rounded-full border border-chat-line bg-chat-paper px-3 py-1 text-[10.5px] font-semibold tracking-[0.09em] text-chat-soft-ink uppercase">
                AI Slaves
              </span>
              <h2 className="font-display text-[34px]/10 font-medium tracking-[-0.03em] text-balance text-chat-ink sm:text-[40px]/11">
                Where should we start?
              </h2>
              <p className="max-w-md text-[14.5px]/6 text-balance text-chat-soft-ink">
                Ask a question, think out loud, or pick up a thread. The agent
                can search the web and act in your tools when you confirm.
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {suggestions.map((prompt) => (
                <Button
                  className={cn(
                    press,
                    "h-10 rounded-full border-chat-line bg-chat-paper px-4 text-[13px] font-medium text-chat-ink hover:bg-chat-beige dark:bg-chat-paper"
                  )}
                  key={prompt}
                  onClick={() => onSuggest?.(prompt)}
                  variant="outline"
                >
                  {prompt}
                  <IconArrowUpRight
                    className="size-4 text-chat-soft-ink"
                    stroke={1.8}
                  />
                </Button>
              ))}
            </div>

            {recent.length > 0 && (
              <div className="flex w-full flex-col gap-1.5 pt-1 text-left">
                <p className="px-2 text-[10.5px] font-semibold tracking-[0.09em] text-chat-soft-ink/75 uppercase">
                  Continue a thread
                </p>
                <div className="overflow-hidden rounded-[20px] border border-chat-line/90 bg-chat-paper/75">
                  {recent.map((t) => (
                    <button
                      className="flex h-14 w-full items-center gap-3.5 px-4 text-left transition-colors not-last:border-b not-last:border-chat-line/70 hover:bg-chat-beige/60 focus-visible:bg-chat-beige/60 focus-visible:ring-3 focus-visible:ring-chat-brand/40 focus-visible:outline-none focus-visible:ring-inset"
                      key={t.id}
                      onClick={() => onOpen(t.id)}
                      type="button"
                    >
                      <span className="flex min-w-0 grow flex-col gap-0.5">
                        <span className="truncate font-display text-[13.5px]/5 font-semibold tracking-[-0.01em] text-chat-ink">
                          {t.title}
                        </span>
                        <span className="truncate text-[12.5px]/4.5 text-chat-soft-ink">
                          {t.preview}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-chat-soft-ink/80">
                        {t.updated}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </MotionSurface>
        </MotionPresence>
      </div>
    )
  }

  const action = (
    label: string,
    icon: React.ReactNode,
    onClick?: () => void
  ) => (
    <Button
      aria-label={label}
      className={cn(
        press,
        "size-7 rounded-full text-chat-soft-ink hover:bg-chat-beige hover:text-chat-ink"
      )}
      onClick={onClick}
      size="icon-sm"
      variant="ghost"
    >
      {icon}
    </Button>
  )

  const lastTurn = thread.turns[thread.turns.length - 1]
  const terminal =
    lastTurn?.role === "assistant" &&
    Boolean(lastTurn.text) &&
    !lastTurn.streaming &&
    !lastTurn.error &&
    !lastTurn.pending

  return (
    <MessageScrollerProvider autoScroll>
      <MessageScroller className="grow">
        <MessageScrollerViewport className="bg-chat-canvas">
          <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-6 px-5 pt-8 pb-6 sm:px-6">
            {thread.turns.map((turn, i) => {
              const day = turn.day ?? thread.group
              const prev = thread.turns[i - 1]
              const divider = !prev || (prev.day ?? thread.group) !== day
              return (
                <Fragment key={turn.id}>
                  {divider && (
                    <div className="flex items-center gap-3 py-1">
                      <div className="h-px grow bg-chat-line/70" />
                      <span className="text-[10.5px] font-semibold tracking-[0.08em] text-chat-soft-ink/70 uppercase">
                        {
                          {
                            today: "Today",
                            yesterday: "Yesterday",
                            week: "This week",
                          }[day]
                        }
                      </span>
                      <div className="h-px grow bg-chat-line/70" />
                    </div>
                  )}
                  {turn.role === "user" ? (
                    <MessageScrollerItem
                      className={cn("group/turn", enter)}
                      key={turn.id}
                      messageId={turn.id}
                    >
                      <AgentChatMessage
                        actions={
                          <div className="flex items-center gap-0.5 opacity-0 transition-opacity group-focus-within/turn:opacity-100 group-hover/turn:opacity-100">
                            {action("Edit", <IconPencil stroke={1.8} />, () =>
                              onEdit(turn)
                            )}
                            {action("Copy", <IconCopy stroke={1.8} />, () =>
                              navigator.clipboard.writeText(turn.text)
                            )}
                          </div>
                        }
                        from="user"
                      >
                        <p className="whitespace-pre-wrap">{turn.text}</p>
                      </AgentChatMessage>
                    </MessageScrollerItem>
                  ) : (
                    <MessageScrollerItem
                      className={cn("group/turn", turn.streaming && enter)}
                      key={turn.id}
                      messageId={turn.id}
                    >
                      <AgentChatMessage
                        actions={
                          !turn.streaming && !turn.error ? (
                            <div className="flex items-center gap-0.5">
                              <SpeakButton text={turn.text} />
                              {action("Copy", <IconCopy stroke={1.8} />, () =>
                                navigator.clipboard.writeText(turn.text)
                              )}
                              {action(
                                "Regenerate",
                                <IconRefresh stroke={1.8} />,
                                () => onRetry(turn.id)
                              )}
                            </div>
                          ) : undefined
                        }
                        author="AI Slaves"
                        className={cn(turn.streaming && "pb-1")}
                        meta={turn.streaming ? "writing…" : undefined}
                      >
                        {turn.error ? (
                          <ErrorNotice
                            altModel={altModel}
                            onRetry={() => onRetry(turn.id)}
                            onRetryAlt={() => onRetry(turn.id, altModel)}
                          />
                        ) : (
                          <>
                            {(turn.streaming || turn.reasoning) && (
                              <Reasoning turn={turn} />
                            )}
                            {turn.text && (
                              <OpenUIMessage
                                isStreaming={turn.streaming}
                                onAction={onAction}
                                text={turn.text}
                              />
                            )}
                            {turn.steps && turn.steps.length > 0 && (
                              <div className="mt-3">
                                <AgentSteps steps={turn.steps} />
                              </div>
                            )}
                            {turn.sources && turn.sources.length > 0 && (
                              <div className="mt-3">
                                <WebSources sources={turn.sources} />
                              </div>
                            )}
                            {turn.pending && onActionResolved && (
                              <div className="mt-4">
                                <ConfirmationCard
                                  actionId={turn.pending.id}
                                  onResolved={onActionResolved}
                                  summary={turn.pending.summary}
                                />
                              </div>
                            )}
                          </>
                        )}
                      </AgentChatMessage>
                    </MessageScrollerItem>
                  )}
                </Fragment>
              )
            })}
            <MotionPresence>
              {terminal && lastTurn && (
                <MotionSurface
                  className="pt-1"
                  key={`complete-${lastTurn.id}`}
                  preset="scale"
                >
                  <AgentState
                    aria-live="off"
                    description="Review the answer above, or ask a follow-up whenever you are ready."
                    label="Answer ready"
                    size="sm"
                    status="complete"
                  />
                </MotionSurface>
              )}
            </MotionPresence>
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton
          className={cn(
            easeOut,
            "bottom-3 h-8 gap-1.5 rounded-full border-chat-line bg-chat-paper px-3.5 text-[12.5px] font-medium text-chat-ink shadow-[var(--chat-shadow)] transition-[translate,scale,opacity,background-color] hover:bg-chat-beige"
          )}
          size="sm"
          variant="outline"
        >
          Jump to latest
        </MessageScrollerButton>
      </MessageScroller>
    </MessageScrollerProvider>
  )
}

function ErrorNotice({
  altModel,
  onRetry,
  onRetryAlt,
}: {
  altModel: string
  onRetry: () => void
  onRetryAlt: () => void
}) {
  const button = `${press} h-8 rounded-full px-3.5 text-[12.5px] font-medium`
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-chat-danger/20 bg-chat-danger/5 p-4">
      <div className="flex items-start gap-3">
        <IconAlertCircle
          className="mt-0.5 size-4 shrink-0 text-chat-danger"
          stroke={2}
        />
        <div className="flex flex-col gap-1">
          <p className="font-display text-[15px]/5.5 font-semibold text-chat-danger">
            The response was interrupted
          </p>
          <p className="text-[13px]/5.5 text-chat-soft-ink">
            The model stopped before finishing. Your message was not lost. Retry
            with the same model or switch to a different one.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-7">
        <Button
          className={cn(
            button,
            "bg-chat-strong text-chat-strong-ink hover:bg-chat-strong/90"
          )}
          onClick={onRetry}
        >
          <IconRefresh className="size-3.5" stroke={2} />
          Retry
        </Button>
        <Button
          className={cn(
            button,
            "border-chat-edge/60 bg-transparent text-chat-ink hover:bg-chat-beige dark:bg-transparent"
          )}
          onClick={onRetryAlt}
          variant="outline"
        >
          Retry with {altModel}
        </Button>
      </div>
    </div>
  )
}

// The thinking of the agent: a line that opens the thought when it is over.
function Reasoning({ turn }: { turn: Turn }) {
  const [open, setOpen] = useState<boolean | undefined>(undefined)
  const running = Boolean(turn.streaming) && !turn.reasoning

  return (
    <Trace>
      <TraceCollapsible onOpenChange={setOpen} open={open ?? running}>
        <TraceCollapsibleTrigger>
          <TraceLine status={running ? "running" : undefined}>
            <TraceIcon>
              {running ? (
                <Spinner className="size-3.5" />
              ) : (
                <IconBrain stroke={1.8} />
              )}
            </TraceIcon>
            <TraceTitle>
              {running
                ? "Thinking"
                : turn.thought
                  ? `Thought for ${turn.thought}s`
                  : "Thinking"}
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        {turn.reasoning && (
          <TraceCollapsibleContent>{turn.reasoning}</TraceCollapsibleContent>
        )}
      </TraceCollapsible>
    </Trace>
  )
}
