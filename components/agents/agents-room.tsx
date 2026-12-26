"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import {
  IconArrowUp,
  IconLoader,
  IconMicrophone,
  IconPhone,
  IconPhoneOff,
  IconPlayerStopFilled,
} from "@tabler/icons-react"

import {
  ParticleAgent,
  type ParticleAgentState,
} from "@/components/ui/particle-agent"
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

// The four moments of a spoken turn. The mic is only ever open on "listening":
// the agent never hears itself, so the exchange stays half-duplex, like two
// people who take turns instead of talking over each other.
type Phase = "idle" | "listening" | "thinking" | "speaking"

const WAITING =
  "Your account is waiting. An administrator grants the access to the platform."

// The agent's own room, inside the platform shell. Talk to it by voice: you
// speak, Groq transcribes, the model answers and Fish Audio reads the answer
// aloud while the figure speaks, then the microphone re-arms for your next
// turn. Typing stays available as well.
export function AgentsRoom() {
  const router = useRouter()
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [talk, setTalk] = useState(false)
  const [phase, setPhase] = useState<Phase>("idle")
  const abort = useRef<AbortController | null>(null)
  const scroll = useRef<HTMLDivElement>(null)

  // The conversation lives in refs so the asynchronous turn never reads a
  // stale render: the microphone callback fires long after the click that set
  // these.
  const convId = useRef<string | null>(null)
  const talkRef = useRef(false)
  const endedRef = useRef(false)
  const handlerRef = useRef<(text: string) => void>(() => {})
  const rearmRef = useRef<() => void>(() => {})
  const dictationCtl = useRef<{ start: () => void; stop: () => void }>({
    start: () => {},
    stop: () => {},
  })

  // The spoken words reach the room through one callback: in a conversation it
  // starts the turn, otherwise it fills the draft.
  const onDictated = useCallback((text: string) => {
    if (talkRef.current) {
      if (text.trim()) {
        handlerRef.current(text)
      } else {
        rearmRef.current()
      }
    } else {
      setDraft((current) => (current.trim() ? `${current} ${text}` : text))
    }
  }, [])

  const {
    error: dictationError,
    interim,
    start: startDictation,
    status: dictationStatus,
    stop: stopDictation,
    supported,
  } = useDictation(onDictated)

  useEffect(() => {
    talkRef.current = talk
  }, [talk])

  const recording = dictationStatus === "recording"
  const transcribing = dictationStatus === "transcribing"

  // The figure wears what the exchange is doing.
  const last = messages[messages.length - 1]
  const agentState: ParticleAgentState = talk
    ? phase === "listening"
      ? "listening"
      : phase === "thinking"
        ? "thinking"
        : phase === "speaking"
          ? "speaking"
          : "idle"
    : busy
      ? last?.text
        ? "streaming"
        : "thinking"
      : draft.trim() || recording
        ? "listening"
        : last?.error
          ? "error"
          : "idle"

  useEffect(() => {
    scroll.current?.scrollTo({ top: scroll.current.scrollHeight })
  }, [messages])

  const patch = (id: string, fn: (message: Message) => Message) =>
    setMessages((prev) => prev.map((m) => (m.id === id ? fn(m) : m)))

  // One question to the agent, streamed. Resolves with the whole answer, or
  // null when the session is gone (401) or the account waits (403): the caller
  // then stops. Throws when the transport or the stream fails.
  const ask = async (
    threadId: string,
    content: string,
    replyId: string,
    onDelta: (text: string) => void,
    onReset: () => void
  ): Promise<string | null> => {
    const controller = new AbortController()
    abort.current = controller
    let answer = ""
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...chatHeaders() },
      signal: controller.signal,
      body: JSON.stringify({
        conversationId: threadId,
        content,
        model: NIM_MODELS[0].id,
        action: "send",
        stream: true,
      }),
    })
    if (!response.ok) {
      if (response.status === 401) {
        router.replace("/sign-in")
        return null
      }
      if (response.status === 403) {
        patch(replyId, (m) => ({ ...m, error: true, text: WAITING }))
        return null
      }
      throw new Error(`chat request failed (${response.status})`)
    }
    await readChatStream(response, (event) => {
      if (event.type === "delta") {
        answer += event.text
        onDelta(event.text)
      } else if (event.type === "reset") {
        answer = ""
        onReset()
      } else if (event.type === "error") {
        throw new Error(event.message)
      }
    })
    return answer
  }

  // The answer, read aloud. Resolves when the voice ends, is stopped or is
  // blocked by the browser: the conversation goes on either way, in silence.
  const speechAudio = useRef<HTMLAudioElement | null>(null)
  const speechUrl = useRef<string | null>(null)
  const speechAbort = useRef<AbortController | null>(null)

  const releaseSpeech = () => {
    speechAudio.current?.pause()
    speechAudio.current = null
    if (speechUrl.current) {
      URL.revokeObjectURL(speechUrl.current)
      speechUrl.current = null
    }
  }

  const stopSpeech = () => {
    speechAbort.current?.abort()
    speechAbort.current = null
    releaseSpeech()
  }

  const speakAnswer = async (text: string) => {
    if (!text.trim()) {
      return
    }
    const abortVoice = new AbortController()
    speechAbort.current = abortVoice
    try {
      const response = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: abortVoice.signal,
      })
      if (!response.ok || abortVoice.signal.aborted) {
        return
      }
      const blob = await response.blob()
      if (abortVoice.signal.aborted) {
        return
      }
      const url = URL.createObjectURL(blob)
      speechUrl.current = url
      const element = new Audio(url)
      speechAudio.current = element
      await new Promise<void>((resolve) => {
        const done = () => resolve()
        element.onended = done
        element.onerror = done
        abortVoice.signal.addEventListener("abort", done, { once: true })
        element.play().catch(done)
      })
      if (speechAudio.current === element) {
        releaseSpeech()
      }
    } catch {
      // Stopped or blocked: the answer stays on screen, the turn simply ends.
    } finally {
      if (speechAbort.current === abortVoice) {
        speechAbort.current = null
      }
    }
  }

  // Open the microphone again for the next turn, unless the conversation ended.
  const rearm = () => {
    if (talkRef.current && !endedRef.current) {
      setPhase("listening")
      startDictation()
    }
  }

  // One spoken turn: the words in, the answer streamed, then read aloud.
  const runTurn = async (text: string) => {
    const threadId = convId.current ?? crypto.randomUUID()
    convId.current = threadId
    const replyId = crypto.randomUUID()
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text },
      { id: replyId, role: "agent", text: "" },
    ])
    setPhase("thinking")
    setBusy(true)
    try {
      const answer = await ask(
        threadId,
        text,
        replyId,
        (delta) => patch(replyId, (m) => ({ ...m, text: m.text + delta })),
        () => patch(replyId, (m) => ({ ...m, text: "" }))
      )
      if (answer === null) {
        endConversation()
        return
      }
      setBusy(false)
      if (talkRef.current) {
        setPhase("speaking")
        await speakAnswer(answer)
      }
      rearm()
    } catch {
      patch(replyId, (m) => ({
        ...m,
        error: true,
        text: m.text || "The answer was interrupted.",
      }))
      setBusy(false)
      rearm()
    } finally {
      if (abort.current) {
        abort.current = null
      }
    }
  }

  // A typed question: the same stream, no voice.
  const send = async () => {
    const text = draft.trim()
    if (!text || busy || transcribing) {
      return
    }
    const threadId = convId.current ?? crypto.randomUUID()
    convId.current = threadId
    const replyId = crypto.randomUUID()
    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: "user", text },
      { id: replyId, role: "agent", text: "" },
    ])
    setDraft("")
    setBusy(true)
    try {
      const answer = await ask(
        threadId,
        text,
        replyId,
        (delta) => patch(replyId, (m) => ({ ...m, text: m.text + delta })),
        () => patch(replyId, (m) => ({ ...m, text: "" }))
      )
      if (answer === null) {
        return
      }
    } catch {
      patch(replyId, (m) => ({
        ...m,
        error: true,
        text: m.text || "The answer was interrupted.",
      }))
    } finally {
      setBusy(false)
      if (abort.current) {
        abort.current = null
      }
    }
  }

  const startConversation = () => {
    endedRef.current = false
    talkRef.current = true
    setTalk(true)
    setPhase("listening")
    startDictation()
  }

  const endConversation = () => {
    endedRef.current = true
    talkRef.current = false
    setTalk(false)
    setPhase("idle")
    setBusy(false)
    stopDictation()
    stopSpeech()
    abort.current?.abort()
    abort.current = null
  }

  // Barge in: cut the answer short and take the turn back.
  const interrupt = () => {
    if (phase === "thinking") {
      abort.current?.abort()
    } else if (phase === "speaking") {
      stopSpeech()
    }
  }

  // The microphone callback fires long after the render that set it up, so the
  // latest turn handlers are kept reachable through refs, refreshed after every
  // render.
  useEffect(() => {
    handlerRef.current = (text: string) => void runTurn(text)
    rearmRef.current = rearm
    dictationCtl.current = { start: startDictation, stop: stopDictation }
  })

  // The microphone and the voice never outlive the page.
  useEffect(
    () => () => {
      endedRef.current = true
      stopDictation()
      stopSpeech()
      abort.current?.abort()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  return (
    <div className="flex h-full min-h-0 flex-col px-4">
      <div className="h-[min(42dvh,420px)] w-full shrink-0">
        <ParticleAgent className="h-full w-full" state={agentState} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto py-4" ref={scroll}>
        {messages.length === 0 ? (
          <p className="pt-4 text-center text-[13px]/5 text-muted-foreground">
            {talk
              ? "Listening — speak, then stop."
              : "Talk to your agent, or type below."}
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
                    (message.role === "agent" && (busy || phase === "thinking")
                      ? "…"
                      : "")}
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

      {talk ? (
        <div className="flex shrink-0 flex-col gap-2 border-t border-border/60 py-3">
          <p
            aria-live="polite"
            className="min-h-5 truncate text-center text-[12.5px]/5 text-muted-foreground"
          >
            {phase === "listening"
              ? interim || "Listening…"
              : phase === "thinking"
                ? "Thinking…"
                : phase === "speaking"
                  ? "Speaking…"
                  : "Ready."}
          </p>
          <div className="flex items-center justify-center gap-2">
            {phase === "listening" ? (
              <Button
                aria-label="Stop listening and send"
                className="h-11 gap-2 rounded-full px-5"
                disabled={transcribing}
                onClick={() => stopDictation()}
                type="button"
              >
                {transcribing ? (
                  <IconLoader className="animate-spin" stroke={2} />
                ) : (
                  <IconArrowUp className="size-4" stroke={2} />
                )}
                {transcribing ? "Transcribing…" : "Send"}
              </Button>
            ) : phase === "idle" ? (
              <Button
                aria-label="Start listening"
                className="h-11 gap-2 rounded-full px-5"
                onClick={() => {
                  setPhase("listening")
                  startDictation()
                }}
                type="button"
              >
                <IconMicrophone className="size-4" stroke={2} />
                Talk
              </Button>
            ) : (
              <Button
                aria-label="Stop the answer"
                className="h-11 gap-2 rounded-full px-5"
                onClick={interrupt}
                type="button"
                variant="ghost"
              >
                <IconPlayerStopFilled className="size-4" />
                Stop
              </Button>
            )}
            <Button
              aria-label="End the conversation"
              className="h-11 gap-2 rounded-full px-4"
              onClick={endConversation}
              type="button"
              variant="outline"
            >
              <IconPhoneOff className="size-4" stroke={2} />
              End
            </Button>
          </div>
        </div>
      ) : (
        <>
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
                    : "Talk to your agent, or type"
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
                onClick={() => (recording ? stopDictation() : startDictation())}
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
          <Button
            aria-label="Start a spoken conversation"
            className="mb-3 h-11 w-full gap-2 rounded-full"
            onClick={startConversation}
            type="button"
            variant="outline"
          >
            <IconPhone className="size-4" stroke={2} />
            Start a conversation
          </Button>
        </>
      )}
    </div>
  )
}
