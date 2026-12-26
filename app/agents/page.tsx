"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import {
  IconArrowLeft,
  IconArrowUp,
  IconLoader,
  IconMicrophone,
  IconPlayerStopFilled,
} from "@tabler/icons-react"

import { DotAgent, type DotAgentState } from "@/components/orbui/dot-agent"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useDictation } from "@/hooks/use-dictation"
import { chatHeaders, readChatStream } from "@/lib/chat-client"
import { NIM_MODELS } from "@/lib/nim-models"
import { cn } from "@/lib/utils"

type Message = {
  id: string
  role: "user" | "agent"
  text: string
  error?: boolean
}

// The agent's own room: the dot figure is the presence, the conversation
// stays short. For now it only talks; the responsibilities come later.
export default function AgentsPage() {
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)
  const scroll = useRef<HTMLDivElement>(null)

  const {
    error: dictationError,
    interim,
    start,
    status: dictationStatus,
    stop,
    supported,
  } = useDictation((text) => {
    setDraft((current) => (current.trim() ? `${current} ${text}` : text))
  })

  const recording = dictationStatus === "recording"
  const transcribing = dictationStatus === "transcribing"

  // The figure wears what the exchange is doing: listening while you write,
  // thinking before the first token, speaking while the answer arrives.
  const agentState: DotAgentState = busy
    ? messages[messages.length - 1]?.text
      ? "speaking"
      : "thinking"
    : draft.trim() || recording
      ? "listening"
      : "idle"

  useEffect(() => {
    scroll.current?.scrollTo({ top: scroll.current.scrollHeight })
  }, [messages])

  const patch = (id: string, fn: (message: Message) => Message) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? fn(m) : m)))

  const send = async () => {
    const text = draft.trim()
    if (!text || busy || transcribing) {
      return
    }
    const threadId = conversationId ?? crypto.randomUUID()
    setConversationId(threadId)
    const replyId = crypto.randomUUID()
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text },
      { id: replyId, role: "agent", text: "" },
    ])
    setDraft("")
    const controller = new AbortController()
    abort.current = controller
    setBusy(true)
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...chatHeaders() },
        signal: controller.signal,
        body: JSON.stringify({
          conversationId: threadId,
          content: text,
          model: NIM_MODELS[0].id,
          action: "send",
          stream: true,
        }),
      })
      if (!response.ok) {
        if (response.status === 401) {
          router.replace("/sign-in")
          return
        }
        if (response.status === 403) {
          patch(replyId, (m) => ({
            ...m,
            error: true,
            text: "Your account is waiting. An administrator grants the access to the platform.",
          }))
          return
        }
        throw new Error(`chat request failed (${response.status})`)
      }
      let failure: string | null = null
      await readChatStream(response, (event) => {
        if (event.type === "delta") {
          patch(replyId, (m) => ({ ...m, text: m.text + event.text }))
        } else if (event.type === "reset") {
          patch(replyId, (m) => ({ ...m, text: "" }))
        } else if (event.type === "error") {
          failure = event.message
        }
      })
      if (failure) {
        throw new Error(failure)
      }
    } catch {
      // The bubble must never stay empty: a failed, refused or stopped
      // answer says so.
      patch(replyId, (m) => ({
        ...m,
        error: true,
        text: m.text || "The answer was interrupted.",
      }))
    } finally {
      setBusy(false)
      if (abort.current === controller) {
        abort.current = null
      }
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex shrink-0 items-center gap-2 px-4 py-2.5">
        <Link
          aria-label="Back to the chat"
          className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          href="/chat"
        >
          <IconArrowLeft className="size-4" stroke={1.8} />
        </Link>
        <span className="text-[13px] font-medium tracking-tight text-muted-foreground">
          Agent
        </span>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 flex-col px-4">
        <div className="flex shrink-0 items-center justify-center pt-2">
          <DotAgent interactive size="min(34dvh, 300px)" state={agentState} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto py-4" ref={scroll}>
          {messages.length === 0 ? (
            <p className="pt-4 text-center text-[13px]/5 text-muted-foreground">
              {recording
                ? "Listening — speak naturally, then stop."
                : "Talk to your agent. For now it only answers."}
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              {messages.map((message) => (
                <div
                  className={cn(
                    "flex",
                    message.role === "user" ? "justify-end" : "justify-start"
                  )}
                  key={message.id}
                >
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-3.5 py-2 text-[14px]/6 wrap-break-word whitespace-pre-wrap",
                      message.role === "user"
                        ? "rounded-br-md bg-muted text-foreground"
                        : message.error
                          ? "rounded-bl-md border border-destructive/30 bg-destructive/5 text-destructive"
                          : "rounded-bl-md border border-border/60 bg-card text-card-foreground"
                    )}
                  >
                    {message.text ||
                      (message.role === "agent" && busy ? "…" : "")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {dictationError && (
          <p className="pb-1 text-[12.5px]/4.5 text-destructive" role="alert">
            {dictationError}
          </p>
        )}
        {recording && interim ? (
          <p
            aria-hidden="true"
            className="truncate pb-1 text-center text-[12px]/4.5 text-muted-foreground italic"
          >
            {interim}
          </p>
        ) : null}

        <form
          className="flex shrink-0 items-end gap-2 border-t border-border/60 py-3"
          onSubmit={(event) => {
            event.preventDefault()
            void send()
          }}
        >
          <Textarea
            aria-label="Message the agent"
            className="max-h-40 min-h-10 flex-1 rounded-2xl px-3.5 py-2.5 text-[14px]/6"
            disabled={transcribing}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                void send()
              }
            }}
            placeholder={
              recording
                ? "Listening…"
                : transcribing
                  ? "Transcribing…"
                  : "Talk to your agent"
            }
            rows={1}
            value={draft}
          />
          {supported && (
            <Button
              aria-label={
                transcribing
                  ? "Transcribing your voice"
                  : recording
                    ? "Stop listening"
                    : "Voice input"
              }
              aria-pressed={recording}
              className={cn(
                "size-10 shrink-0 rounded-full",
                recording &&
                  "bg-destructive/10 text-destructive hover:bg-destructive/15 hover:text-destructive"
              )}
              disabled={transcribing}
              onClick={() => (recording ? stop() : void start())}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              {transcribing ? (
                <IconLoader className="animate-spin" stroke={2} />
              ) : recording ? (
                <IconPlayerStopFilled className="animate-pulse motion-reduce:animate-none" />
              ) : (
                <IconMicrophone stroke={2} />
              )}
            </Button>
          )}
          {busy ? (
            <Button
              aria-label="Stop the answer"
              className="size-10 shrink-0 rounded-full"
              onClick={() => abort.current?.abort()}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <IconPlayerStopFilled className="size-4" />
            </Button>
          ) : (
            <Button
              aria-label="Send the message"
              className="size-10 shrink-0 rounded-full"
              disabled={!draft.trim() || transcribing}
              size="icon-sm"
              type="submit"
            >
              <IconArrowUp className="size-4" stroke={2} />
            </Button>
          )}
        </form>
      </main>
    </div>
  )
}
