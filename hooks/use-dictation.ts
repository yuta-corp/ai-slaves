"use client"

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"

export type DictationStatus = "idle" | "recording" | "transcribing"

// The Web Speech API is not in the DOM types yet, and Chrome still exposes it
// under the webkit prefix. Only the surface the composer uses is described.
type SpeechResult = {
  readonly isFinal: boolean
  readonly length: number
  readonly 0: { readonly transcript: string }
}

type SpeechResultEvent = {
  readonly resultIndex: number
  readonly results: {
    readonly length: number
    readonly [index: number]: SpeechResult
  }
}

type SpeechRecognitionLike = {
  continuous: boolean
  interimResults: boolean
  lang: string
  maxAlternatives: number
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: { readonly error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function speechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") {
    return null
  }
  const scope = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  const ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition
  return typeof ctor === "function" ? ctor : null
}

function extensionOf(type: string) {
  if (type.includes("mp4") || type.includes("m4a")) {
    return ".m4a"
  }
  if (type.includes("ogg")) {
    return ".ogg"
  }
  if (type.includes("wav")) {
    return ".wav"
  }
  return ".webm"
}

function hasDictation() {
  return (
    Boolean(speechRecognition()) ||
    (typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined")
  )
}

const subscribeNothing = () => () => {}

const speechErrors: Record<string, string> = {
  "not-allowed": "The microphone was refused.",
  "service-not-allowed": "The browser speech service was refused.",
  network: "The browser speech service is unavailable.",
  "no-speech": "No speech was heard.",
  "audio-capture": "No microphone was found.",
}

/**
 * The dictation of the composer. The browser's own speech recognition is free
 * and needs no key; note that Chrome sends the audio to Google for it. When
 * the browser has no speech engine, the microphone records and the server
 * turns the recording into text with Fish Audio. The key never reaches the
 * browser.
 */
export function useDictation(onText: (text: string) => void) {
  const [status, setStatus] = useState<DictationStatus>("idle")
  const [error, setError] = useState<string | null>(null)
  // The words being heard, before the browser settles on them.
  const [interim, setInterim] = useState("")
  // The server renders without the mic; the browser adds it once hydrated.
  const supported = useSyncExternalStore(
    subscribeNothing,
    hasDictation,
    () => false
  )

  const mounted = useRef(true)
  const starting = useRef(false)
  const recognition = useRef<SpeechRecognitionLike | null>(null)
  const spoken = useRef("")
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const chunks = useRef<Blob[]>([])
  const upload = useRef<AbortController | null>(null)
  // The callback lives in a ref: the composer can pass a new function on every
  // render without restarting a recording.
  const emit = useRef(onText)
  useEffect(() => {
    emit.current = onText
  }, [onText])

  const release = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop())
    stream.current = null
    recorder.current = null
    chunks.current = []
  }, [])

  // The microphone never outlives the page. An aborted upload or an ending
  // speech session can no longer write into the composer.
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      recognition.current?.abort()
      recognition.current = null
      upload.current?.abort()
      upload.current = null
      const active = recorder.current
      release()
      if (active && active.state !== "inactive") {
        try {
          active.stop()
        } catch {
          // The recorder was already released by the browser.
        }
      }
    }
  }, [release])

  const stop = useCallback(() => {
    if (recognition.current) {
      recognition.current.stop()
      return
    }
    recorder.current?.stop()
  }, [])

  const startListening = useCallback(() => {
    const Ctor = speechRecognition()
    if (!Ctor) {
      return false
    }
    setError(null)
    spoken.current = ""
    setInterim("")

    const instance = new Ctor()
    instance.continuous = true
    instance.interimResults = true
    instance.maxAlternatives = 1
    instance.lang =
      navigator.language || document.documentElement.lang || "en-US"

    instance.onresult = (event) => {
      if (!mounted.current) {
        return
      }
      let settled = ""
      let pending = ""
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i]
        const text = result[0]?.transcript?.trim() ?? ""
        if (!text) {
          continue
        }
        if (result.isFinal) {
          settled = settled ? `${settled} ${text}` : text
        } else {
          pending = pending ? `${pending} ${text}` : text
        }
      }
      spoken.current = settled
      setInterim(pending)
    }

    instance.onerror = (event) => {
      if (!mounted.current) {
        return
      }
      if (event.error !== "aborted") {
        setError(
          speechErrors[event.error] ?? "The recording could not be transcribed."
        )
      }
    }

    instance.onend = () => {
      if (recognition.current === instance) {
        recognition.current = null
      }
      if (!mounted.current) {
        return
      }
      const text = spoken.current.trim()
      spoken.current = ""
      setInterim("")
      setStatus("idle")
      if (text) {
        emit.current(text)
      }
    }

    try {
      instance.start()
    } catch {
      setError("The microphone could not be started.")
      return true
    }
    recognition.current = instance
    setStatus("recording")
    return true
  }, [])

  const startRecorder = useCallback(async () => {
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setError("This browser cannot record audio.")
      return
    }
    setError(null)

    let media: MediaStream
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError("The microphone was refused.")
      return
    }
    if (!mounted.current) {
      media.getTracks().forEach((track) => track.stop())
      return
    }
    stream.current = media
    chunks.current = []

    try {
      const instance = new MediaRecorder(media)
      recorder.current = instance

      instance.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.current.push(event.data)
        }
      }

      instance.onstop = async () => {
        if (!mounted.current) {
          return
        }
        const type = instance.mimeType || "audio/webm"
        const audio = new Blob(chunks.current, { type })
        release()
        setStatus("transcribing")
        const abort = new AbortController()
        upload.current = abort
        try {
          const form = new FormData()
          form.append("audio", audio, `speech${extensionOf(type)}`)
          const response = await fetch("/api/voice/transcribe", {
            method: "POST",
            body: form,
            signal: abort.signal,
          })
          if (!mounted.current || abort.signal.aborted) {
            return
          }
          const payload = (await response.json()) as {
            text?: string
            error?: string
          }
          if (!response.ok) {
            setError(payload.error ?? "The recording could not be transcribed.")
          } else if (payload.text) {
            emit.current(payload.text)
          }
        } catch {
          if (mounted.current && !abort.signal.aborted) {
            setError("The recording could not be transcribed.")
          }
        } finally {
          if (upload.current === abort) {
            upload.current = null
          }
          if (mounted.current) {
            setStatus("idle")
          }
        }
      }

      instance.start()
      setStatus("recording")
    } catch {
      release()
      setError("The microphone could not be started.")
    }
  }, [release])

  const start = useCallback(async () => {
    if (
      status !== "idle" ||
      starting.current ||
      recognition.current ||
      recorder.current
    ) {
      return
    }
    starting.current = true
    try {
      if (startListening()) {
        return
      }
      await startRecorder()
    } finally {
      starting.current = false
    }
  }, [startListening, startRecorder, status])

  return { error, interim, setError, start, status, stop, supported }
}
