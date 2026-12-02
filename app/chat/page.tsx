"use client"

import {
  IconCheck,
  IconChevronDown,
  IconLayoutSidebar,
  IconShare,
} from "@tabler/icons-react"
import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Kbd } from "@/components/ui/kbd"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { ChatSidebar } from "@/components/chat-03/chat-sidebar"
import { CommandMenu } from "@/components/chat-03/command-menu"
import { type Attachment, Composer } from "@/components/chat-03/composer"
import {
  Conversation,
  type Thread,
  type Turn,
} from "@/components/chat-03/conversation"
import { NvidiaLogo } from "@/components/brand/nvidia-logo"
import { NIM_MODELS } from "@/lib/nim-models"
import data from "./data.json" with { type: "json" }

const seed = data.threads as Thread[]

const tokenDelay = 40

type ChatSession = {
  conversationId: string
  token: string
}

type ChatResponse = {
  conversationId: string
  token: string
  messageId: string
  userMessageId: string
  reply: string
  reasoning: string | null
}

type AskOptions = {
  action?: "send" | "regenerate" | "replace"
  targetMessageId?: string
  userMessageId?: string
  model?: string
}

export default function Chat03() {
  const [threads, setThreads] = useState(seed)
  const [activeId, setActiveId] = useState<string | null>("heat-pump")
  const [draft, setDraft] = useState("")
  const [attachment, setAttachment] = useState<Attachment | null>(null)
  const [model, setModel] = useState(NIM_MODELS[0].id)
  const [search, setSearch] = useState(false)
  const [sessions, setSessions] = useState<Record<string, ChatSession>>({})
  const [pendingReplace, setPendingReplace] = useState<{
    threadId: string
    messageId: string
  } | null>(null)
  const timer = useRef<number | null>(null)
  const abort = useRef<AbortController | null>(null)

  const thread = threads.find((t) => t.id === activeId) ?? null
  const streaming = thread?.turns.some((t) => t.streaming) ?? false
  const altModel = NIM_MODELS.find((m) => m.id !== model)?.id ?? model
  const modelLabel = (id: string) =>
    NIM_MODELS.find((m) => m.id === id)?.label ?? id

  const patch = (threadId: string, turnId: string, fn: (t: Turn) => Turn) =>
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? { ...t, turns: t.turns.map((m) => (m.id === turnId ? fn(m) : m)) }
          : t
      )
    )

  const stream = (
    threadId: string,
    turnId: string,
    answer: string,
    reasoning?: string,
    thought?: number
  ) => {
    patch(threadId, turnId, (t) => ({
      ...t,
      text: "",
      reasoning,
      thought: undefined,
      error: undefined,
      streaming: true,
    }))
    let shown = 0
    const tick = () => {
      shown = Math.min(answer.length, shown + 2 + Math.floor(Math.random() * 5))
      const done = shown >= answer.length
      patch(threadId, turnId, (t) => ({
        ...t,
        text: answer.slice(0, shown),
        thought: done ? thought : t.thought,
        streaming: !done,
      }))
      timer.current = done
        ? null
        : window.setTimeout(tick, tokenDelay * (0.5 + Math.random()))
    }
    tick()
  }

  const ask = async (
    question: string,
    threadId: string,
    turnId: string,
    options: AskOptions = {}
  ): Promise<ChatResponse | null> => {
    const controller = new AbortController()
    abort.current = controller
    const session = sessions[threadId]
    const startedAt = Date.now()
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: session?.conversationId,
          token: session?.token,
          content: question,
          model: options.model ?? model,
          action: options.action ?? "send",
          targetMessageId: options.targetMessageId,
          userMessageId: options.userMessageId,
        }),
      })
      if (!response.ok) {
        throw new Error(`chat request failed (${response.status})`)
      }
      const payload = (await response.json()) as ChatResponse
      setSessions((prev) => ({
        ...prev,
        [threadId]: {
          conversationId: payload.conversationId,
          token: payload.token,
        },
      }))
      patch(threadId, turnId, (t) => ({ ...t, messageId: payload.messageId }))
      const thought = Math.max(1, Math.round((Date.now() - startedAt) / 1000))
      stream(
        threadId,
        turnId,
        payload.reply,
        payload.reasoning ?? undefined,
        thought
      )
      return payload
    } catch {
      patch(threadId, turnId, (t) => ({
        ...t,
        streaming: false,
        error: true,
      }))
      return null
    } finally {
      if (abort.current === controller) {
        abort.current = null
      }
    }
  }

  const stop = () => {
    if (timer.current) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    abort.current?.abort()
    const live = thread?.turns.find((t) => t.streaming)
    if (thread && live) {
      patch(thread.id, live.id, (t) => ({
        ...t,
        streaming: false,
        error: true,
      }))
    }
  }

  const send = () => {
    const text = draft.trim()
    if (!text) {
      return
    }
    const userMessageId = crypto.randomUUID()
    const replyId = crypto.randomUUID()
    const turns: Turn[] = [
      {
        id: crypto.randomUUID(),
        role: "user",
        text,
        day: "today",
        messageId: userMessageId,
      },
      {
        id: replyId,
        role: "assistant",
        text: "",
        streaming: true,
        day: "today",
      },
    ]
    const id = thread?.id ?? crypto.randomUUID()
    const replacement =
      pendingReplace?.threadId === id ? pendingReplace.messageId : undefined
    setThreads((prev) =>
      thread
        ? [
            {
              ...thread,
              updated: "now",
              group: "today",
              turns: [
                ...thread.turns.map((t) => ({
                  ...t,
                  day: t.day ?? thread.group,
                })),
                ...turns,
              ],
            },
            ...prev.filter((t) => t.id !== id),
          ]
        : [
            {
              id,
              title: text.split(" ").slice(0, 5).join(" "),
              preview: text,
              updated: "now",
              group: "today",
              turns,
            },
            ...prev,
          ]
    )
    setActiveId(id)
    setDraft("")
    setAttachment(null)
    setPendingReplace(null)
    void ask(text, id, replyId, {
      action: replacement ? "replace" : "send",
      targetMessageId: replacement,
      userMessageId,
    })
  }

  const retry = (turnId: string, next?: string) => {
    if (!thread) {
      return
    }
    const modelId = next
      ? (NIM_MODELS.find((m) => m.label === next)?.id ?? next)
      : model
    if (next) {
      setModel(modelId)
    }
    const index = thread.turns.findIndex((t) => t.id === turnId)
    const target = thread.turns[index]
    const question = thread.turns
      .slice(0, index)
      .reverse()
      .find((t) => t.role === "user")
    if (!target || !question) {
      return
    }
    // The conversation is truncated at the retried turn, in the database and
    // in the UI, so both stay in sync.
    setThreads((prev) =>
      prev.map((t) =>
        t.id === thread.id ? { ...t, turns: t.turns.slice(0, index + 1) } : t
      )
    )
    patch(thread.id, turnId, (t) => ({
      ...t,
      text: "",
      thought: undefined,
      reasoning: undefined,
      error: undefined,
      streaming: true,
    }))

    if (target.messageId) {
      void ask(question.text, thread.id, turnId, {
        action: "regenerate",
        targetMessageId: target.messageId,
        model: modelId,
      })
      return
    }

    const userTurn = thread.turns
      .slice(0, index)
      .reverse()
      .find((t) => t.role === "user")
    const replacement = userTurn?.messageId
    void ask(question.text, thread.id, turnId, {
      action: replacement ? "replace" : "send",
      targetMessageId: replacement,
      model: modelId,
    }).then((payload) => {
      if (payload && replacement) {
        patch(thread.id, userTurn!.id, (t) => ({
          ...t,
          messageId: payload.userMessageId,
        }))
      }
    })
  }

  const edit = (turn: Turn) => {
    if (!thread) {
      return
    }
    const at = thread.turns.findIndex((t) => t.id === turn.id)
    setThreads((prev) =>
      prev.map((t) =>
        t.id === thread.id ? { ...t, turns: t.turns.slice(0, at) } : t
      )
    )
    setDraft(turn.text)
    setPendingReplace(
      turn.messageId ? { threadId: thread.id, messageId: turn.messageId } : null
    )
  }

  return (
    <SidebarProvider
      className="h-dvh min-h-0"
      style={{ "--sidebar-width": "260px" } as React.CSSProperties}
    >
      <ChatSidebar
        activeId={activeId}
        onChange={(next) => {
          setThreads(next)
          if (activeId && !next.some((t) => t.id === activeId)) {
            setActiveId(null)
          }
        }}
        onNew={() => {
          setActiveId(null)
          setPendingReplace(null)
        }}
        onSearch={() => setSearch(true)}
        onSelect={setActiveId}
        threads={threads}
        user={data.user}
      />
      <SidebarInset className="min-h-0 bg-background">
        <header className="flex h-13 shrink-0 items-center gap-2.5 border-b px-4">
          <SidebarTrigger className="size-7.5 rounded-lg text-muted-foreground">
            <IconLayoutSidebar className="size-4" stroke={1.8} />
          </SidebarTrigger>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  className="h-8 gap-1.5 rounded-lg px-2.5 text-[13px]"
                  variant="secondary"
                />
              }
            >
              <NvidiaLogo className="size-3.5" />
              {modelLabel(model)}
              <IconChevronDown
                className="size-3 text-muted-foreground"
                stroke={2}
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              className="w-75 rounded-xl p-1.5"
              sideOffset={6}
            >
              <DropdownMenuGroup className="flex flex-col gap-0.5">
                {NIM_MODELS.map((m) => (
                  <DropdownMenuItem
                    className={cn(
                      "gap-2.5 rounded-md px-2.5 py-2",
                      m.id === model && "bg-muted"
                    )}
                    key={m.id}
                    onClick={() => setModel(m.id)}
                  >
                    <span className="flex grow flex-col gap-0.5">
                      <span className="flex items-center gap-1.5 text-[13px]/4 font-medium">
                        <NvidiaLogo className="size-3 shrink-0" />
                        {m.label}
                      </span>
                      <span className="text-[11px]/3.5 text-muted-foreground">
                        {m.description}
                      </span>
                    </span>
                    {m.id === model && (
                      <IconCheck className="size-3.5" stroke={2.2} />
                    )}
                    <Kbd className="h-4.5 border border-border bg-background px-1.5 font-mono text-[10px]">
                      {m.reasoning ? "think" : "fast"}
                    </Kbd>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="grow" />
          {thread && (
            <Button
              aria-label="Share thread"
              className="size-7.5 rounded-lg text-muted-foreground"
              size="icon-sm"
              variant="ghost"
            >
              <IconShare className="size-4" stroke={1.8} />
            </Button>
          )}
        </header>

        <Conversation
          altModel={modelLabel(altModel)}
          onEdit={edit}
          onOpen={setActiveId}
          onRetry={retry}
          recent={threads.filter((t) => !t.pinned).slice(0, 3)}
          thread={thread}
        />

        <Composer
          attachment={attachment}
          draft={draft}
          onAttachment={setAttachment}
          onDraft={setDraft}
          onSend={send}
          onStop={stop}
          streaming={streaming}
        />
      </SidebarInset>

      <CommandMenu
        onNew={(text) => {
          setActiveId(null)
          setDraft(text)
        }}
        onOpen={setActiveId}
        onOpenChange={setSearch}
        open={search}
        threads={threads}
      />
    </SidebarProvider>
  )
}
