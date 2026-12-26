"use client"

// AI Composer — a white pill that opens into a rectangle: the message on top,
// the model, the search toggle and the action (mic, then arrow) below. Adapted
// from the design by Aakash Mehra: the attachments and the research toggle are
// dropped (the chat has no backend for either), the microphone is the real
// dictation, the model list is the real NIM catalogue, and the brushwork is
// warmed to sit on the chat's paper. The text is controlled by the chat, which
// also owns the draft, the edit flow and the send.

import { useEffect, useRef, useState, type FormEvent } from "react"
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
} from "motion/react"
import { ArrowUp, Check, ChevronUp, Globe, Mic, Square } from "lucide-react"

import { useDictation } from "@/hooks/use-dictation"
import { cn } from "@/lib/utils"

export type AIComposerModel = { id: string; name: string; note: string }

export type AIComposerProps = {
  /** The example asks the placeholder cycles through. */
  prompts?: string[]
  /** The models the pill can switch between. */
  models: AIComposerModel[]
  /** The controlled message, owned by the chat. */
  value: string
  onValueChange: (value: string) => void
  /** The selected model, controlled by the chat. */
  model: string
  onModelChange: (id: string) => void
  /** The web search, controlled by the chat. */
  search: boolean
  onSearchChange: (value: boolean) => void
  /** Sends the message; the chat answers with the selected model and search. */
  onSubmit: (message: string) => void
  /** True while the agent is answering: the action becomes a stop. */
  streaming?: boolean
  onStop?: () => void
  className?: string
}

const DEFAULT_PROMPTS = [
  "What can you do for me today?",
  "Summarize my week in a few lines",
  "Draft a clear reply I can send",
  "Find the last email about the budget",
  "Plan the next steps of a project",
]

const SPRING = { type: "spring", stiffness: 420, damping: 34 } as const
const EASE = [0.22, 1, 0.36, 1] as const

export function AIComposer({
  prompts = DEFAULT_PROMPTS,
  models,
  value,
  onValueChange,
  model,
  onModelChange,
  search,
  onSearchChange,
  onSubmit,
  streaming = false,
  onStop,
  className,
}: AIComposerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [hover, setHover] = useState(false)
  const [focus, setFocus] = useState(false)
  const [prompt, setPrompt] = useState(0)
  const [menu, setMenu] = useState(false)
  const [sent, setSent] = useState<null | { id: number; text: string }>(null)
  const nextId = useRef(0)

  const {
    error: dictationError,
    interim,
    start,
    status,
    stop,
    supported,
  } = useDictation((spoken) => {
    onValueChange(value.trim() ? `${value} ${spoken}` : spoken)
  })

  const listening = status === "recording"
  const transcribing = status === "transcribing"
  const hasText = value.trim().length > 0
  const big = hover || focus || listening || menu || hasText

  // Cycle the placeholder while the field is empty.
  useEffect(() => {
    if (hasText || listening || prompts.length === 0) {
      return
    }
    const timer = window.setInterval(
      () => setPrompt((p) => (p + 1) % prompts.length),
      3000
    )
    return () => window.clearInterval(timer)
  }, [hasText, listening, prompts.length])

  const selected = models.find((m) => m.id === model) ?? models[0]

  const send = (event?: FormEvent) => {
    event?.preventDefault()
    const message = value.trim()
    if (!message || streaming) {
      return
    }
    if (listening) {
      stop()
    }
    onSubmit(message)
    setSent({ id: nextId.current++, text: message })
    inputRef.current?.focus()
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      if (menu) {
        setMenu(false)
        return
      }
      if (listening) {
        stop()
      }
      inputRef.current?.blur()
    }
  }

  // The action: stop the answer, stop the dictation, send, or open the mic.
  const action = streaming
    ? "stop-answer"
    : listening
      ? "stop-dictation"
      : hasText
        ? "send"
        : "mic"

  const placeholder = listening
    ? interim || "Listening…"
    : prompts.length > 0
      ? prompts[prompt % prompts.length]
      : "Message"

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={cn("relative flex w-full justify-center", className)}
        onKeyDown={onKeyDown}
      >
        <Brushwork />
        {menu && (
          <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
        )}

        <form
          onSubmit={send}
          className="relative z-20 w-full"
          style={{ maxWidth: big ? 660 : 560 }}
        >
          {/* the last thing sent drifts up and away */}
          <AnimatePresence>
            {sent && (
              <motion.p
                key={sent.id}
                initial={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                animate={{ opacity: 0, y: -80, filter: "blur(6px)" }}
                transition={{ duration: 0.9, ease: EASE }}
                onAnimationComplete={() => setSent(null)}
                className="pointer-events-none absolute top-5 left-5 max-w-[80%] truncate text-[17px] text-chat-ink"
              >
                {sent.text}
              </motion.p>
            )}
          </AnimatePresence>

          <LayoutGroup>
            <motion.div
              layout
              transition={SPRING}
              onMouseEnter={() => setHover(true)}
              onMouseLeave={() => setHover(false)}
              onClick={() => inputRef.current?.focus()}
              className="relative cursor-text rounded-[26px] bg-chat-paper"
              style={{
                padding: big ? 12 : 8,
                boxShadow: big
                  ? "var(--chat-shadow), 0 0 0 1px rgb(0 0 0 / 0.05)"
                  : "0 0 0 1px rgb(0 0 0 / 0.05), 0 12px 28px -12px rgb(0 0 0 / 0.16)",
                transition: "box-shadow .5s ease",
              }}
            >
              {/* Same elements in both shapes; only the grid changes, so the
                  field never loses focus. */}
              <div
                className="grid items-center gap-x-2"
                style={{
                  gridTemplateColumns: "1fr auto auto",
                  gridTemplateAreas: big
                    ? '"input input input" "model tools action"'
                    : '"input input action"',
                  rowGap: big ? 10 : 0,
                }}
              >
                {/* message, with the cycling placeholder behind it */}
                <motion.div
                  layout="position"
                  transition={SPRING}
                  className="relative min-w-0"
                  style={{ gridArea: "input" }}
                >
                  <input
                    ref={inputRef}
                    value={value}
                    onChange={(e) => onValueChange(e.target.value)}
                    onFocus={() => setFocus(true)}
                    onBlur={() => setFocus(false)}
                    aria-label="Message"
                    autoComplete="off"
                    className="relative z-10 h-10 w-full bg-transparent px-2 text-[16px] text-chat-ink outline-none"
                  />
                  {!hasText && (
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 right-0 left-2 flex items-center overflow-hidden"
                    >
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={listening ? "listening" : prompt}
                          initial={{ y: 16, opacity: 0, filter: "blur(6px)" }}
                          animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                          exit={{ y: -16, opacity: 0, filter: "blur(6px)" }}
                          transition={{ duration: 0.55, ease: EASE }}
                          className="truncate text-[16px] text-chat-soft-ink"
                        >
                          {placeholder}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                  )}
                </motion.div>

                {/* model: hidden while the pill is closed */}
                <motion.div
                  layout="position"
                  initial={false}
                  animate={
                    big
                      ? { opacity: 1, x: 0, filter: "blur(0px)" }
                      : { opacity: 0, x: -6, filter: "blur(4px)" }
                  }
                  transition={
                    big
                      ? { duration: 0.35, delay: 0.08, ease: EASE }
                      : { duration: 0.1 }
                  }
                  inert={!big}
                  className={cn(
                    "relative",
                    !big && "pointer-events-none absolute"
                  )}
                  style={{ gridArea: big ? "model" : undefined }}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMenu((m) => !m)
                    }}
                    aria-haspopup="listbox"
                    aria-expanded={menu}
                    className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-chat-ink transition-colors hover:bg-chat-beige focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-ink"
                  >
                    {selected?.name ?? "Model"}
                    <motion.span
                      animate={{ rotate: menu ? 180 : 0 }}
                      transition={{
                        type: "spring",
                        stiffness: 500,
                        damping: 30,
                      }}
                      className="grid"
                    >
                      <ChevronUp
                        className="size-4 text-chat-soft-ink"
                        strokeWidth={2.4}
                      />
                    </motion.span>
                  </button>

                  <AnimatePresence>
                    {menu && (
                      <motion.ul
                        role="listbox"
                        aria-label="Model"
                        initial={{
                          opacity: 0,
                          y: 8,
                          scale: 0.96,
                          filter: "blur(6px)",
                        }}
                        animate={{
                          opacity: 1,
                          y: 0,
                          scale: 1,
                          filter: "blur(0px)",
                        }}
                        exit={{
                          opacity: 0,
                          y: 8,
                          scale: 0.96,
                          filter: "blur(6px)",
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 520,
                          damping: 34,
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="absolute bottom-full left-0 z-30 mb-3 w-[272px] origin-bottom-left rounded-[20px] bg-chat-paper p-1.5 shadow-[var(--chat-shadow)]"
                      >
                        {models.map((m, i) => (
                          <motion.li
                            key={m.id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.03 * i }}
                          >
                            <button
                              type="button"
                              role="option"
                              aria-selected={m.id === model}
                              onClick={() => {
                                onModelChange(m.id)
                                setMenu(false)
                                inputRef.current?.focus()
                              }}
                              className="flex w-full cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 text-left transition-colors hover:bg-chat-beige focus-visible:bg-chat-beige focus-visible:outline-none"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block text-[14px] font-medium text-chat-ink">
                                  {m.name}
                                </span>
                                <span className="block text-[12px] text-chat-soft-ink">
                                  {m.note}
                                </span>
                              </span>
                              {m.id === model && (
                                <Check
                                  className="size-4 shrink-0 text-chat-ink"
                                  strokeWidth={2.4}
                                />
                              )}
                            </button>
                          </motion.li>
                        ))}
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </motion.div>

                {/* search toggle */}
                <motion.div
                  layout="position"
                  initial={false}
                  animate={
                    big
                      ? { opacity: 1, x: 0, filter: "blur(0px)" }
                      : { opacity: 0, x: -6, filter: "blur(4px)" }
                  }
                  transition={
                    big
                      ? { duration: 0.35, delay: 0.12, ease: EASE }
                      : { duration: 0.1 }
                  }
                  inert={!big}
                  className={cn(
                    "flex items-center gap-1.5",
                    !big && "pointer-events-none absolute"
                  )}
                  style={{ gridArea: big ? "tools" : undefined }}
                >
                  <button
                    type="button"
                    aria-pressed={search}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSearchChange(!search)
                    }}
                    className={cn(
                      "flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-ink",
                      search
                        ? "bg-chat-ink text-chat-paper"
                        : "text-chat-ink shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)] hover:bg-chat-beige"
                    )}
                  >
                    <Globe className="size-4" strokeWidth={2} />
                    <span className="hidden sm:inline">Search</span>
                  </button>
                </motion.div>

                {/* mic, stop or send */}
                <motion.div
                  layout="position"
                  transition={SPRING}
                  className="flex items-center gap-2.5 justify-self-end"
                  style={{ gridArea: "action" }}
                >
                  <AnimatePresence>
                    {listening && big && <Bars />}
                  </AnimatePresence>
                  <button
                    type={action === "send" ? "submit" : "button"}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (action === "stop-answer") {
                        onStop?.()
                      } else if (action === "stop-dictation") {
                        stop()
                      } else if (action === "mic") {
                        start()
                      }
                    }}
                    aria-label={
                      action === "send"
                        ? "Send"
                        : action === "stop-answer"
                          ? "Stop the answer"
                          : action === "stop-dictation"
                            ? "Stop dictation"
                            : "Voice input"
                    }
                    aria-pressed={listening}
                    className="relative grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-full bg-chat-ink text-chat-paper transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-chat-ink active:scale-95 disabled:opacity-50"
                    disabled={transcribing || (action === "mic" && !supported)}
                  >
                    {listening && (
                      <motion.span
                        aria-hidden
                        className="absolute inset-0 rounded-full bg-chat-ink"
                        animate={{ scale: [1, 1.5], opacity: [0.35, 0] }}
                        transition={{
                          duration: 1.2,
                          repeat: Infinity,
                          ease: "easeOut",
                        }}
                      />
                    )}
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span
                        key={action}
                        initial={{
                          opacity: 0,
                          scale: 0.4,
                          rotate: -45,
                          filter: "blur(4px)",
                        }}
                        animate={{
                          opacity: 1,
                          scale: 1,
                          rotate: 0,
                          filter: "blur(0px)",
                        }}
                        exit={{
                          opacity: 0,
                          scale: 0.4,
                          rotate: 45,
                          filter: "blur(4px)",
                        }}
                        transition={{
                          type: "spring",
                          stiffness: 520,
                          damping: 28,
                        }}
                        className="relative grid place-items-center"
                      >
                        {action === "send" ? (
                          <ArrowUp className="size-5" strokeWidth={2.4} />
                        ) : action === "stop-answer" ||
                          action === "stop-dictation" ? (
                          <Square className="size-3.5 fill-current" />
                        ) : (
                          <Mic className="size-5" strokeWidth={2.2} />
                        )}
                      </motion.span>
                    </AnimatePresence>
                  </button>
                </motion.div>
              </div>

              {dictationError && (
                <p
                  className="px-2 pt-1 text-[12px]/4 text-chat-danger"
                  role="alert"
                >
                  {dictationError}
                </p>
              )}
            </motion.div>
          </LayoutGroup>
        </form>
      </div>
    </MotionConfig>
  )
}

/* Warm brush strokes: the demo's pink/blue/violet swept into the chat's clay,
   olive, gold and peach, so the pill sits on paint that belongs to the paper. */
const STROKES = [
  {
    d: "M10 90 C 110 20, 240 140, 390 60",
    c: "#e0a181",
    sw: 70,
    blur: 44,
    op: 0.5,
    x: "-12%",
    y: "6%",
    w: "72vw",
    r: -12,
    dx: 40,
    dy: 20,
    dr: 6,
    t: 24,
  },
  {
    d: "M10 50 C 140 120, 250 0, 390 80",
    c: "#cdd6b4",
    sw: 80,
    blur: 48,
    op: 0.42,
    x: "40%",
    y: "-4%",
    w: "70vw",
    r: 18,
    dx: -50,
    dy: 30,
    dr: -8,
    t: 28,
  },
  {
    d: "M10 80 C 120 0, 280 130, 390 40",
    c: "#e9cf8a",
    sw: 60,
    blur: 46,
    op: 0.36,
    x: "-6%",
    y: "58%",
    w: "64vw",
    r: 10,
    dx: 60,
    dy: -24,
    dr: 7,
    t: 30,
  },
  {
    d: "M10 40 C 150 130, 250 10, 390 100",
    c: "#e7b79c",
    sw: 70,
    blur: 42,
    op: 0.44,
    x: "48%",
    y: "62%",
    w: "62vw",
    r: -16,
    dx: -40,
    dy: -30,
    dr: -6,
    t: 26,
  },
  {
    d: "M10 70 C 130 10, 260 120, 390 50",
    c: "#d8c39a",
    sw: 50,
    blur: 40,
    op: 0.4,
    x: "18%",
    y: "34%",
    w: "56vw",
    r: -4,
    dx: 30,
    dy: 26,
    dr: 5,
    t: 34,
  },
  {
    d: "M10 60 C 120 110, 270 10, 390 70",
    c: "#d97757",
    sw: 14,
    blur: 9,
    op: 0.3,
    x: "6%",
    y: "22%",
    w: "50vw",
    r: -20,
    dx: 50,
    dy: 14,
    dr: 8,
    t: 22,
  },
  {
    d: "M10 70 C 140 0, 260 130, 390 40",
    c: "#8fa17f",
    sw: 12,
    blur: 8,
    op: 0.3,
    x: "52%",
    y: "18%",
    w: "44vw",
    r: 22,
    dx: -36,
    dy: 24,
    dr: -7,
    t: 25,
  },
  {
    d: "M10 50 C 130 120, 250 0, 390 90",
    c: "#c98a63",
    sw: 10,
    blur: 7,
    op: 0.28,
    x: "30%",
    y: "74%",
    w: "46vw",
    r: -8,
    dx: 40,
    dy: -18,
    dr: 6,
    t: 27,
  },
  {
    d: "M10 80 C 150 20, 240 120, 390 30",
    c: "#e0b07f",
    sw: 9,
    blur: 7,
    op: 0.28,
    x: "62%",
    y: "48%",
    w: "36vw",
    r: 14,
    dx: -30,
    dy: -20,
    dr: -5,
    t: 23,
  },
]

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"

function Brushwork() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {STROKES.map((s, i) => (
        // each stroke is its own blurred layer, so drifting it is a cheap transform
        <motion.div
          key={i}
          className="absolute will-change-transform"
          style={{
            left: s.x,
            top: s.y,
            width: s.w,
            opacity: s.op,
            filter: `blur(${s.blur}px)`,
          }}
          initial={{ rotate: s.r }}
          animate={{
            x: [0, s.dx, 0],
            y: [0, s.dy, 0],
            rotate: [s.r, s.r + s.dr, s.r],
          }}
          transition={{ duration: s.t, repeat: Infinity, ease: "easeInOut" }}
        >
          <svg
            viewBox="0 0 400 140"
            className="block h-auto w-full overflow-visible"
          >
            <path
              d={s.d}
              fill="none"
              stroke={s.c}
              strokeWidth={s.sw}
              strokeLinecap="round"
            />
          </svg>
        </motion.div>
      ))}
      <div
        className="absolute inset-0 opacity-[0.18] mix-blend-soft-light"
        style={{ backgroundImage: GRAIN }}
      />
    </div>
  )
}

/** Voice bars beside the mic while it listens. */
function Bars() {
  const bars = [0.5, 0.9, 0.6, 1, 0.7, 0.45, 0.85, 0.55]
  return (
    <motion.span
      aria-hidden
      className="flex h-6 items-center gap-[3px]"
      initial={{ opacity: 0, x: 6, filter: "blur(4px)" }}
      animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
      exit={{ opacity: 0, x: 6, filter: "blur(4px)" }}
    >
      {bars.map((h, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-chat-ink"
          style={{ height: 20 }}
          animate={{ scaleY: [0.2, h, 0.3, h * 0.7, 0.2] }}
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
