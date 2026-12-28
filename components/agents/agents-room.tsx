"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowUp, Loader, Mic, Square } from "lucide-react"

import {
  ParticleAgent,
  type ParticleAgentState,
} from "@/components/ui/particle-agent"
import { useDictation } from "@/hooks/use-dictation"
import { chatHeaders, readChatStream } from "@/lib/chat-client"
import { NIM_MODELS } from "@/lib/nim-models"
import { cn } from "@/lib/utils"

// The four moments of a spoken turn. The mic is only ever open on "listening":
// the agent never hears itself, so the exchange stays half-duplex, like two
// people who take turns.
type Phase = "idle" | "listening" | "thinking" | "speaking"

const WAITING =
  "Your account is waiting. An administrator grants the access to the platform."
// The conversation closes on its own after this long without a word, so the
// microphone never stays open on an empty room.
const IDLE_MS = 30_000

const EASE = [0.22, 1, 0.36, 1] as const

// The agent's room: a voice conversation, Jarvis-style. One button, one
// figure. You tap and speak; the agent thinks, answers aloud, and listens
// again. The whole exchange lives on as a caption; the full history stays in
// the chat.
export function AgentsRoom() {
  const router = useRouter()
  const [talk, setTalk] = useState(false)
  const [phase, setPhase] = useState<Phase>("idle")
  const [answer, setAnswer] = useState("")
  const [notice, setNotice] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)

  // The conversation lives in refs so the asynchronous turn never reads a
  // stale render: the microphone callback fires long after the tap that set
  // these.
  const convId = useRef<string | null>(null)
  const talkRef = useRef(false)
  const endedRef = useRef(false)
  const handlerRef = useRef<(text: string) => void>(() => {})
  const rearmRef = useRef<() => void>(() => {})
  const endRef = useRef<() => void>(() => {})

  const {
    error: dictationError,
    interim,
    start,
    status,
    stop,
    supported,
  } = useDictation((spoken) => {
    if (!talkRef.current) {
      return
    }
    if (spoken.trim()) {
      handlerRef.current(spoken)
    } else {
      rearmRef.current()
    }
  })

  const listening = status === "recording"
  const transcribing = status === "transcribing"

  useEffect(() => {
    talkRef.current = talk
  }, [talk])

  // The figure wears what the exchange is doing.
  const agentState: ParticleAgentState =
    phase === "listening"
      ? "listening"
      : phase === "thinking"
        ? "thinking"
        : phase === "speaking"
          ? "speaking"
          : "idle"

  // One question to the agent, streamed. Resolves with the whole answer, or
  // null when the session is gone (401) or the account waits (403).
  const ask = async (
    content: string,
    onDelta: (full: string) => void
  ): Promise<string | null> => {
    const controller = new AbortController()
    abort.current = controller
    let accumulated = ""
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...chatHeaders() },
      signal: controller.signal,
      body: JSON.stringify({
        conversationId: convId.current ?? crypto.randomUUID(),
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
        setNotice(WAITING)
        return null
      }
      throw new Error(`chat request failed (${response.status})`)
    }
    try {
      await readChatStream(response, (event) => {
        if (event.type === "delta") {
          accumulated += event.text
          onDelta(accumulated)
        } else if (event.type === "reset") {
          accumulated = ""
          onDelta("")
        } else if (event.type === "error") {
          throw new Error(event.message)
        }
      })
    } catch (error) {
      // The stream broke: close the connection instead of letting it hang.
      controller.abort()
      throw error
    }
    return accumulated
  }

  // The answer, read aloud. Resolves when the voice ends, is stopped or is
  // blocked by the browser: the turn ends either way.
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
    const voice = new AbortController()
    speechAbort.current = voice
    try {
      const response = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: voice.signal,
      })
      if (!response.ok || voice.signal.aborted) {
        return
      }
      const blob = await response.blob()
      if (voice.signal.aborted) {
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
        voice.signal.addEventListener("abort", done, { once: true })
        element.play().catch(done)
      })
      if (speechAudio.current === element) {
        releaseSpeech()
      }
    } catch {
      // Stopped or blocked: the answer stays on screen, the turn simply ends.
    } finally {
      if (speechAbort.current === voice) {
        speechAbort.current = null
      }
    }
  }

  // Open the microphone again for the next turn, unless the conversation ended.
  const rearm = () => {
    if (talkRef.current && !endedRef.current) {
      setPhase("listening")
      start()
    }
  }

  // One spoken turn: the words in, the answer streamed into the caption, then
  // read aloud, then the microphone re-arms.
  const runTurn = async (text: string) => {
    convId.current = convId.current ?? crypto.randomUUID()
    setNotice(null)
    setAnswer("")
    setPhase("thinking")
    try {
      const spoken = await ask(text, setAnswer)
      if (spoken === null) {
        endRef.current()
        return
      }
      if (talkRef.current) {
        setPhase("speaking")
        await speakAnswer(spoken)
      }
      rearm()
    } catch {
      setNotice("The answer was interrupted. Tap to try again.")
      rearm()
    } finally {
      if (abort.current) {
        abort.current = null
      }
    }
  }

  const startConversation = () => {
    endedRef.current = false
    talkRef.current = true
    setTalk(true)
    setNotice(null)
    setAnswer("")
    setPhase("listening")
    start()
  }

  const endConversation = () => {
    endedRef.current = true
    talkRef.current = false
    setTalk(false)
    setPhase("idle")
    setAnswer("")
    stop()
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

  // The latest handlers stay reachable from the microphone callback and the
  // idle timer, which fire long after the tap that armed them.
  useEffect(() => {
    handlerRef.current = (text: string) => void runTurn(text)
    rearmRef.current = rearm
    endRef.current = endConversation
  })

  // The conversation closes on its own when the room goes quiet.
  useEffect(() => {
    if (!talk || phase !== "listening") {
      return
    }
    const timer = window.setTimeout(() => endRef.current(), IDLE_MS)
    return () => window.clearTimeout(timer)
  }, [talk, phase, interim])

  // The microphone and the voice never outlive the page.
  useEffect(
    () => () => {
      endedRef.current = true
      stop()
      stopSpeech()
      abort.current?.abort()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )

  // The single button: start, send the turn, or take it back.
  const action = !talk
    ? "start"
    : phase === "listening"
      ? "send"
      : phase === "thinking" || phase === "speaking"
        ? "stop"
        : "start"

  const onButton = () => {
    if (action === "start") {
      startConversation()
    } else if (action === "send") {
      stop()
    } else {
      interrupt()
    }
  }

  const caption = notice
    ? notice
    : !talk
      ? supported
        ? "Your agent listens and answers aloud."
        : "This browser cannot use the microphone here."
      : phase === "listening"
        ? interim || "Listening…"
        : phase === "thinking"
          ? answer || "Thinking…"
          : phase === "speaking"
            ? answer
            : ""

  return (
    // The stage fills the content area edge to edge: the figure is the room,
    // and the caption and the single button float over its base on a paper fade.
    <div className="relative flex h-[calc(100svh-3.5rem)] min-h-[480px] w-full flex-1 flex-col overflow-hidden bg-background">
      <ParticleAgent
        className="absolute inset-0 h-full w-full"
        state={agentState}
      />

      <div className="pointer-events-none relative z-10 mt-auto flex w-full flex-col items-center px-4 pb-6 sm:pb-8">
        <div
          aria-hidden
          className="absolute inset-x-0 -top-32 bottom-0 -z-10 bg-gradient-to-t from-background via-background/80 to-transparent"
        />

        <div className="pointer-events-auto flex max-h-28 min-h-16 w-full max-w-xl shrink-0 items-center justify-center px-2 pb-3">
          <AnimatePresence mode="wait">
            <motion.p
              key={notice ? "notice" : phase}
              initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
              transition={{ duration: 0.4, ease: EASE }}
              className={cn(
                "max-h-28 overflow-y-auto text-center text-[15.5px]/6.5 text-pretty wrap-break-word",
                notice ? "text-destructive" : "text-muted-foreground",
                phase === "listening" && !interim && "italic"
              )}
            >
              {caption}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="pointer-events-auto flex shrink-0 flex-col items-center gap-3">
          <div className="flex items-center gap-3">
            <AnimatePresence>{listening && <Bars />}</AnimatePresence>
            <motion.button
              type="button"
              onClick={onButton}
              disabled={transcribing || (!supported && action === "start")}
              aria-label={
                action === "start"
                  ? "Start the conversation"
                  : action === "send"
                    ? "Send and stop listening"
                    : "Stop the answer"
              }
              whileTap={{ scale: 0.94 }}
              className={cn(
                "relative grid size-[72px] place-items-center rounded-full text-background shadow-[0_16px_32px_-14px_rgb(20_23_27/0.6)] ring-1 ring-foreground/10 transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                action === "stop" ? "bg-muted-foreground" : "bg-foreground",
                "disabled:opacity-40"
              )}
            >
              {listening && (
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-foreground"
                  animate={{ scale: [1, 1.45], opacity: [0.35, 0] }}
                  transition={{
                    duration: 1.4,
                    repeat: Infinity,
                    ease: "easeOut",
                  }}
                />
              )}
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={action}
                  initial={{ opacity: 0, scale: 0.4, filter: "blur(4px)" }}
                  animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, scale: 0.4, filter: "blur(4px)" }}
                  transition={{ type: "spring", stiffness: 420, damping: 28 }}
                  className="relative grid place-items-center"
                >
                  {action === "start" ? (
                    <Mic className="size-7" strokeWidth={2} />
                  ) : action === "send" ? (
                    <ArrowUp className="size-7" strokeWidth={2.4} />
                  ) : transcribing ? (
                    <Loader className="size-6 animate-spin" strokeWidth={2} />
                  ) : (
                    <Square className="size-5 fill-current" />
                  )}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
          <p
            aria-live="polite"
            className="min-h-4 text-[11px]/4 font-semibold tracking-[0.12em] text-muted-foreground uppercase"
          >
            {!talk
              ? "Tap to talk"
              : phase === "listening"
                ? "Listening"
                : phase === "thinking"
                  ? "Thinking"
                  : phase === "speaking"
                    ? "Speaking"
                    : ""}
          </p>
          {dictationError && (
            <p className="text-[12px]/4 text-destructive" role="alert">
              {dictationError}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

/** Voice bars beside the button while the microphone is open. */
function Bars() {
  const bars = [0.5, 0.9, 0.6, 1, 0.7, 0.45, 0.85, 0.55]
  return (
    <motion.span
      aria-hidden
      className="flex h-7 items-center gap-[3px]"
      initial={{ opacity: 0, x: 6, filter: "blur(4px)" }}
      animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, x: 6, filter: "blur(4px)" }}
    >
      {bars.map((height, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-foreground"
          style={{ height: 22 }}
          animate={{ scaleY: [0.2, height, 0.3, height * 0.7, 0.2] }}
          transition={{
            duration: 0.9 + (i % 4) * 0.15,
            repeat: Infinity,
            ease: "easeInOut",
            delay: i * 0.05,
          }}
        />
      ))}
    </motion.span>
  )
}
