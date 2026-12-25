"use client"

import {
  IconCheck,
  IconChevronDown,
  IconLayoutSidebar,
  IconShare,
  IconSparkles,
} from "@tabler/icons-react"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import type { ActionEvent } from "@openuidev/react-lang"
import { safeOpenUrl } from "@openuidev/react-ui"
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
import {
  ChatSidebar,
  type ThreadUpdate,
} from "@/components/chat-03/chat-sidebar"
import { CommandMenu } from "@/components/chat-03/command-menu"
import { Composer } from "@/components/chat-03/composer"
import {
  Conversation,
  chatStatus,
  type Thread,
  type Turn,
} from "@/components/chat-03/conversation"
import { AgentChatHeader } from "@/components/ui/agent-chat"
import { chatFonts } from "@/app/chat/fonts"
import { NvidiaLogo } from "@/components/brand/nvidia-logo"
import { UserMenu } from "@/components/auth/user-menu"
import { chatHeaders, rememberShareToken } from "@/lib/chat-client"
import { type StoredConversation, toThread } from "@/lib/chat-view"
import { questionFromAction } from "@/lib/openui-action"
import { availableNimModels, NIM_MODELS } from "@/lib/nim-models"
import type { AgentStep } from "@/lib/agent-types"
import type { ActionSummary } from "@/lib/connectors/types"
import type { WebSource } from "@/lib/tavily"
import type { ActionResolution } from "@/components/chat-03/confirmation-card"

// The particle figure is WebGL and large: it only loads when the panel opens.
const AgentPanel = dynamic(
  () =>
    import("@/components/chat-03/agent-panel").then(
      (module) => module.AgentPanel
    ),
  { ssr: false }
)

type ChatResponse = {
  conversationId: string
  messageId: string
  userMessageId: string
  reply: string
  reasoning: string | null
  steps: AgentStep[]
  sources: WebSource[]
  pending: {
    id: string | null
    tool: string
    summary: ActionSummary
  } | null
}

// The answer streams as newline-delimited JSON: the text arrives as the
// model writes it, then the payload closes the stream.
type ChatStreamEvent =
  | { type: "delta"; text: string }
  | { type: "reset" }
  | { type: "done"; payload: ChatResponse }
  | { type: "error"; message: string }

type AskOptions = {
  action?: "send" | "regenerate" | "replace"
  targetMessageId?: string
  userMessageId?: string
  model?: string
}

const modelLabel = (id: string) =>
  NIM_MODELS.find((model) => model.id === id)?.label ?? id

const MODELS_CACHE_KEY = "ai-slaves:nim-models"

export default function Chat03() {
  const router = useRouter()
  const [threads, setThreads] = useState<Thread[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [models, setModels] = useState(NIM_MODELS)
  const [model, setModel] = useState(NIM_MODELS[0].id)
  const [webSearch, setWebSearch] = useState(false)
  const [search, setSearch] = useState(false)
  const [pendingReplace, setPendingReplace] = useState<{
    threadId: string
    messageId: string
  } | null>(null)
  const [denied, setDenied] = useState(false)
  const [agentOpen, setAgentOpen] = useState(false)
  const abort = useRef<AbortController | null>(null)

  const thread = threads.find((t) => t.id === activeId) ?? null
  const streaming = thread?.turns.some((t) => t.streaming) ?? false
  const altModel = models.find((m) => m.id !== model)?.id ?? model
  const status = chatStatus(thread)

  // The session can expire and the role can be revoked while the chat is
  // open: the API answers 401 or 403 and the page follows.
  const refused = useCallback(
    (response: Response) => {
      if (response.status === 401) {
        router.replace("/sign-in")
        return true
      }
      if (response.status === 403) {
        setDenied(true)
        return true
      }
      return false
    },
    [router]
  )

  // The conversations live in Postgres: they are restored on every load. A
  // shared link opens the conversation it points to, and the dashboard links
  // to a conversation of the user by its id.
  useEffect(() => {
    let cancelled = false
    const params = new URLSearchParams(window.location.search)
    const shared = params.get("share")
    const wanted = params.get("conversation")
    if (shared) {
      rememberShareToken(shared)
      window.history.replaceState(null, "", "/chat")
    }
    const load = async () => {
      const response = await fetch(
        shared ? `/api/chat?share=${encodeURIComponent(shared)}` : "/api/chat",
        { headers: chatHeaders() }
      )
      if (refused(response)) {
        return
      }
      if (!response.ok) {
        return
      }
      const payload = (await response.json()) as {
        conversations: StoredConversation[]
        opened: string | null
      }
      if (cancelled) {
        return
      }
      const restored = payload.conversations.map(toThread)
      setThreads(restored)
      const own = wanted
        ? payload.conversations.find((c) => c.id === wanted)?.id
        : undefined
      setActiveId(payload.opened ?? own ?? payload.conversations[0]?.id ?? null)
      if (own) {
        // The link has done its job: the address goes back to the chat.
        window.history.replaceState(null, "", "/chat")
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [refused])

  // The provider retires models without a deploy: once per browser session,
  // narrow the picker to the curated models the catalogue still reports.
  useEffect(() => {
    let cancelled = false
    const apply = (ids: string[]) => {
      const available = availableNimModels(ids)
      if (cancelled || available.length === 0) {
        return false
      }
      setModels(available)
      setModel((current) =>
        available.some((m) => m.id === current) ? current : available[0].id
      )
      return true
    }
    try {
      const cached = window.sessionStorage.getItem(MODELS_CACHE_KEY)
      if (cached) {
        const ids: unknown = JSON.parse(cached)
        if (
          Array.isArray(ids) &&
          ids.every((id) => typeof id === "string") &&
          apply(ids as string[])
        ) {
          return
        }
      }
    } catch {
      // A missing or broken cache falls through to the refresh.
    }
    const load = async () => {
      const response = await fetch("/api/models")
      if (refused(response) || !response.ok) {
        return
      }
      const payload = (await response.json()) as { models?: unknown }
      if (!Array.isArray(payload.models)) {
        return
      }
      const ids = payload.models.filter(
        (id): id is string => typeof id === "string"
      )
      try {
        window.sessionStorage.setItem(MODELS_CACHE_KEY, JSON.stringify(ids))
      } catch {
        // Storage can be refused: the refreshed list still applies.
      }
      apply(ids)
    }
    void load().catch(() => {})
    return () => {
      cancelled = true
    }
  }, [refused])

  const patch = (threadId: string, turnId: string, fn: (t: Turn) => Turn) =>
    setThreads((prev) =>
      prev.map((t) =>
        t.id === threadId
          ? { ...t, turns: t.turns.map((m) => (m.id === turnId ? fn(m) : m)) }
          : t
      )
    )

  const ask = async (
    question: string,
    threadId: string,
    turnId: string,
    options: AskOptions = {}
  ): Promise<ChatResponse | null> => {
    const controller = new AbortController()
    abort.current = controller
    const startedAt = Date.now()
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...chatHeaders() },
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: threadId,
          content: question,
          model: options.model ?? model,
          action: options.action ?? "send",
          targetMessageId: options.targetMessageId,
          userMessageId: options.userMessageId,
          search: webSearch,
          stream: true,
        }),
      })
      if (!response.ok) {
        if (refused(response)) {
          return null
        }
        throw new Error(`chat request failed (${response.status})`)
      }
      const reader = response.body?.getReader()
      if (!reader) {
        throw new Error("the response has no body")
      }
      const decoder = new TextDecoder()
      const result: { payload: ChatResponse | null } = { payload: null }
      let buffer = ""
      let arriving = ""
      let failure: string | null = null
      let frame = 0

      // The tokens arrive faster than React can render them: the deltas wait
      // for the next frame and land in one patch.
      const flush = () => {
        frame = 0
        if (!arriving) {
          return
        }
        const chunk = arriving
        arriving = ""
        patch(threadId, turnId, (turn) => ({
          ...turn,
          text: turn.text + chunk,
        }))
      }
      const schedule = () => {
        if (frame === 0) {
          frame = requestAnimationFrame(flush)
        }
      }
      const handle = (line: string) => {
        if (!line.trim()) {
          return
        }
        const event = JSON.parse(line) as ChatStreamEvent
        if (event.type === "delta") {
          arriving += event.text
          schedule()
        } else if (event.type === "reset") {
          arriving = ""
          patch(threadId, turnId, (turn) => ({ ...turn, text: "" }))
        } else if (event.type === "done") {
          result.payload = event.payload
        } else if (event.type === "error") {
          failure = event.message
        }
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          break
        }
        buffer += decoder.decode(value, { stream: true })
        let newline = buffer.indexOf("\n")
        while (newline >= 0) {
          handle(buffer.slice(0, newline))
          buffer = buffer.slice(newline + 1)
          newline = buffer.indexOf("\n")
        }
      }
      buffer += decoder.decode()
      if (buffer.trim()) {
        handle(buffer)
      }
      if (frame !== 0) {
        cancelAnimationFrame(frame)
      }
      flush()

      if (failure) {
        throw new Error(failure)
      }
      if (!result.payload) {
        throw new Error("the stream ended without an answer")
      }
      const payload = result.payload
      patch(threadId, turnId, (turn) => ({
        ...turn,
        text: payload.reply,
        messageId: payload.messageId,
        reasoning: payload.reasoning ?? undefined,
        thought: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
        streaming: false,
        error: undefined,
        steps: payload.steps,
        sources: payload.sources,
        pending:
          payload.pending && payload.pending.id
            ? {
                id: payload.pending.id,
                tool: payload.pending.tool,
                summary: payload.pending.summary,
              }
            : undefined,
      }))
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId ? { ...t, updated: "now", group: "today" } : t
        )
      )
      return payload
    } catch {
      patch(threadId, turnId, (turn) => ({
        ...turn,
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
    abort.current?.abort()
    const live = thread?.turns.find((t) => t.streaming)
    if (thread && live) {
      patch(thread.id, live.id, (turn) => ({
        ...turn,
        streaming: false,
        error: true,
      }))
    }
  }

  const send = (message?: string, action: "send" | "replace" = "replace") => {
    const text = (message ?? draft).trim()
    if (!text) {
      return
    }
    const id = thread?.id ?? crypto.randomUUID()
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
    const replacement =
      action === "replace" && pendingReplace?.threadId === id
        ? pendingReplace.messageId
        : undefined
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
              title: text.slice(0, 60),
              preview: text,
              updated: "now",
              group: "today",
              turns,
            },
            ...prev,
          ]
    )
    setActiveId(id)
    // A question that comes from a click in a generated answer does not
    // touch what the user is writing.
    if (message === undefined) {
      setDraft("")
      setPendingReplace(null)
    }
    void ask(text, id, replyId, {
      action: replacement ? "replace" : "send",
      targetMessageId: replacement,
      userMessageId,
    })
  }

  // A click in a generated answer: the chat asks the model again, or opens
  // the link the answer carries. It never rewrites the history.
  const onAction = (event: ActionEvent) => {
    if (event.type === "open_url") {
      safeOpenUrl(String(event.params?.url ?? ""))
      return
    }
    if (event.type === "continue_conversation") {
      send(questionFromAction(event), "send")
    }
  }

  // The user confirmed, modified or cancelled an action: the card leaves and
  // the answer of the agent comes in, in the thread that owned the card.
  const onActionResolved = (result: ActionResolution) => {
    setThreads((prev) =>
      prev.map((t) =>
        t.turns.some((turn) => turn.pending?.id === result.actionId)
          ? {
              ...t,
              updated: "now",
              group: "today",
              turns: [
                ...t.turns.map((turn) =>
                  turn.pending?.id === result.actionId
                    ? { ...turn, pending: undefined }
                    : turn
                ),
                {
                  id: crypto.randomUUID(),
                  role: "assistant" as const,
                  text: result.reply,
                  messageId: result.messageId,
                  day: "today" as const,
                },
              ],
            }
          : t
      )
    )
  }

  const retry = (turnId: string, next?: string) => {
    if (!thread) {
      return
    }
    const modelId = next
      ? (models.find((m) => m.label === next)?.id ?? next)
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
    patch(thread.id, turnId, (turn) => ({
      ...turn,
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
    const userMessageId = replacement ? crypto.randomUUID() : undefined
    if (userTurn && userMessageId) {
      patch(thread.id, userTurn.id, (turn) => ({
        ...turn,
        messageId: userMessageId,
      }))
    }
    void ask(question.text, thread.id, turnId, {
      action: replacement ? "replace" : "send",
      targetMessageId: replacement,
      userMessageId,
      model: modelId,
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

  const update = async (id: string, changes: ThreadUpdate) => {
    const response = await fetch("/api/chat", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...chatHeaders() },
      body: JSON.stringify({ id, ...changes }),
    })
    if (!response.ok) {
      refused(response)
      return
    }
    const payload = (await response.json()) as {
      title: string
      pinned: boolean
      archived: boolean
    }
    setThreads((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              title: payload.title,
              pinned: payload.pinned,
              archived: payload.archived,
            }
          : t
      )
    )
  }

  const share = async (id: string) => {
    const response = await fetch("/api/chat", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...chatHeaders() },
      body: JSON.stringify({ id, share: true }),
    })
    if (!response.ok) {
      refused(response)
      return
    }
    const payload = (await response.json()) as { shareToken: string }
    await navigator.clipboard.writeText(
      `${window.location.origin}/chat?share=${payload.shareToken}`
    )
  }

  const remove = async (id: string) => {
    const response = await fetch(`/api/chat?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: chatHeaders(),
    })
    if (!response.ok) {
      refused(response)
      return
    }
    setThreads((prev) => prev.filter((t) => t.id !== id))
    setActiveId((current) => (current === id ? null : current))
  }

  if (denied) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-8">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold tracking-tight">
            Your account is waiting
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            An administrator grants the access to the platform. Ask an
            administrator of Yuta Corporation to grant it to you.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => router.push("/")} variant="outline">
            Back to the home page
          </Button>
          <UserMenu />
        </div>
      </main>
    )
  }

  return (
    <SidebarProvider
      className={cn("agent-chat h-dvh min-h-0", chatFonts)}
      style={{ "--sidebar-width": "260px" } as React.CSSProperties}
    >
      <ChatSidebar
        activeId={activeId}
        onDelete={remove}
        onNew={() => {
          setActiveId(null)
          setPendingReplace(null)
        }}
        onSearch={() => setSearch(true)}
        onSelect={setActiveId}
        onShare={share}
        onUpdate={update}
        threads={threads}
      />
      <SidebarInset className="min-h-0 bg-background">
        <AgentChatHeader
          actions={
            <>
              <Button
                aria-label="Open the agent panel"
                className="size-8 rounded-full text-chat-soft-ink hover:bg-chat-beige hover:text-chat-ink lg:hidden"
                onClick={() => setAgentOpen(true)}
                size="icon-sm"
                variant="ghost"
              >
                <IconSparkles className="size-4" stroke={1.8} />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      className="h-8 gap-1.5 rounded-full border border-chat-line bg-chat-paper px-3 text-[12.5px] font-medium text-chat-ink hover:bg-chat-beige dark:bg-chat-paper"
                      variant="outline"
                    />
                  }
                >
                  <NvidiaLogo className="size-3.5" />
                  <span className="hidden sm:inline">{modelLabel(model)}</span>
                  <IconChevronDown
                    className="size-3 text-chat-soft-ink"
                    stroke={2}
                  />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="agent-chat w-75 rounded-2xl border-chat-line bg-chat-paper p-1.5 text-chat-ink shadow-[var(--chat-shadow)]"
                  sideOffset={6}
                >
                  <DropdownMenuGroup className="flex flex-col gap-0.5">
                    {models.map((m) => (
                      <DropdownMenuItem
                        className={cn(
                          "gap-2.5 rounded-xl px-2.5 py-2 focus:bg-chat-beige",
                          m.id === model && "bg-chat-beige/70"
                        )}
                        key={m.id}
                        onClick={() => setModel(m.id)}
                      >
                        <span className="flex grow flex-col gap-0.5">
                          <span className="flex items-center gap-1.5 text-[13px]/4 font-medium">
                            <NvidiaLogo className="size-3 shrink-0" />
                            {m.label}
                          </span>
                          <span className="text-[11px]/3.5 text-chat-soft-ink">
                            {m.description}
                          </span>
                        </span>
                        {m.id === model && (
                          <IconCheck className="size-3.5" stroke={2.2} />
                        )}
                        <Kbd className="h-4.5 border border-chat-line bg-chat-canvas px-1.5 font-mono text-[10px]">
                          {m.reasoning ? "think" : "fast"}
                        </Kbd>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
              {thread && thread.owned !== false && (
                <Button
                  aria-label="Share thread"
                  className="size-8 rounded-full text-chat-soft-ink hover:bg-chat-beige hover:text-chat-ink"
                  onClick={() => void share(thread.id)}
                  size="icon-sm"
                  variant="ghost"
                >
                  <IconShare className="size-4" stroke={1.8} />
                </Button>
              )}
              <UserMenu />
            </>
          }
          description={
            thread
              ? `${modelLabel(model)} · your working companion`
              : "Your working companion · NVIDIA NIM"
          }
          leading={
            <SidebarTrigger className="size-8 rounded-full text-chat-soft-ink hover:bg-chat-beige hover:text-chat-ink">
              <IconLayoutSidebar className="size-4" stroke={1.8} />
            </SidebarTrigger>
          }
          onStatusClick={() => setAgentOpen(true)}
          status={status.status}
          statusDescription={status.description}
          statusLabel={status.label}
          title={thread?.title ?? "AI Slaves"}
        />

        <Conversation
          altModel={modelLabel(altModel)}
          onAction={onAction}
          onActionResolved={onActionResolved}
          onEdit={edit}
          onOpen={setActiveId}
          onRetry={retry}
          onSuggest={(text) => send(text, "send")}
          recent={threads.filter((t) => !t.pinned && !t.archived).slice(0, 3)}
          thread={thread}
        />

        <Composer
          draft={draft}
          onDraft={setDraft}
          onSearch={setWebSearch}
          onSend={send}
          onStop={stop}
          search={webSearch}
          streaming={streaming}
        />
      </SidebarInset>

      {agentOpen && (
        <AgentPanel
          description={status.description}
          label={status.label}
          model={modelLabel(model)}
          onOpenChange={setAgentOpen}
          open={agentOpen}
          status={status.status}
        />
      )}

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
