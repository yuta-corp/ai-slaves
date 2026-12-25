"use client"

import {
  IconLoader,
  IconPlayerStopFilled,
  IconVolume2,
} from "@tabler/icons-react"
import { useCallback, useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const press =
  "ease-[cubic-bezier(0.23,1,0.32,1)] transition-[scale,background-color,color] duration-150 active:scale-[0.96] motion-reduce:active:scale-100"

/**
 * Reads an answer aloud. The server turns the text into audio with the voice
 * service; the browser only plays it. Nothing is stored.
 */
export function SpeakButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle")
  const [error, setError] = useState<string | null>(null)
  const audio = useRef<HTMLAudioElement | null>(null)
  const objectUrl = useRef<string | null>(null)
  const controller = useRef<AbortController | null>(null)

  const releaseAudio = useCallback(() => {
    audio.current?.pause()
    audio.current = null
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current)
      objectUrl.current = null
    }
  }, [])

  const stop = useCallback(() => {
    releaseAudio()
    controller.current?.abort()
    controller.current = null
    setState("idle")
  }, [releaseAudio])

  // The voice never outlives the answer.
  useEffect(
    () => () => {
      releaseAudio()
      controller.current?.abort()
      controller.current = null
    },
    [releaseAudio]
  )

  const toggle = useCallback(async () => {
    if (state !== "idle") {
      stop()
      return
    }
    setError(null)
    setState("loading")
    const abort = new AbortController()
    controller.current = abort
    try {
      const response = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: abort.signal,
      })
      if (controller.current !== abort || abort.signal.aborted) {
        return
      }
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string
        } | null
        setError(payload?.error ?? "The voice could not be generated.")
        setState("idle")
        controller.current = null
        return
      }
      const blob = await response.blob()
      if (controller.current !== abort || abort.signal.aborted) {
        return
      }
      const url = URL.createObjectURL(blob)
      objectUrl.current = url
      const element = new Audio(url)
      audio.current = element
      element.onended = () => {
        if (controller.current === abort) {
          controller.current = null
        }
        releaseAudio()
        setState("idle")
      }
      setState("playing")
      await element.play()
    } catch {
      // The member stopped it or the voice failed: back to rest.
      if (controller.current === abort) {
        controller.current = null
      }
      if (abort.signal.aborted) {
        return
      }
      releaseAudio()
      setState("idle")
    }
  }, [releaseAudio, state, stop, text])

  if (!text.trim()) {
    return null
  }

  return (
    <span className="relative inline-flex">
      <Button
        aria-label={
          state === "playing"
            ? "Stop reading"
            : state === "loading"
              ? "Loading the voice"
              : "Read aloud"
        }
        aria-pressed={state === "playing"}
        className={cn(
          press,
          "size-7 rounded-full text-chat-soft-ink hover:bg-chat-beige hover:text-chat-ink",
          state === "playing" && "text-chat-brand hover:text-chat-brand",
          error && "text-chat-danger hover:text-chat-danger"
        )}
        onClick={() => void toggle()}
        size="icon-sm"
        title={error ?? undefined}
        type="button"
        variant="ghost"
      >
        {state === "loading" ? (
          <IconLoader className="animate-spin" stroke={2} />
        ) : state === "playing" ? (
          <IconPlayerStopFilled stroke={2} />
        ) : (
          <IconVolume2 stroke={1.8} />
        )}
      </Button>
      {error && (
        <span
          className="absolute right-0 bottom-full z-20 mb-1 w-max max-w-56 rounded-lg border border-chat-danger/25 bg-chat-paper px-2.5 py-1.5 text-[11.5px]/4 text-chat-danger shadow-[var(--chat-shadow)]"
          role="alert"
        >
          {error}
        </span>
      )}
    </span>
  )
}
