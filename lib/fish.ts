import { isProgram, readableText } from "@/lib/openui-program"

// Fish Audio gives the assistant a voice: it reads the answers aloud and turns
// the dictation of the member into text. The key lives in the environment of
// the server, the browser never sees it.

const TTS_URL = "https://api.fish.audio/v1/tts"
const ASR_URL = "https://api.fish.audio/v1/asr"

// The upstream detail can carry account information: the server logs it, the
// browser only ever receives the message of the error. The status stays on the
// error so a route can tell an empty balance from an outage.
export class FishError extends Error {
  readonly status: number

  constructor(status: number, detail: string) {
    super(`Fish Audio request failed (${status}): ${detail.slice(0, 300)}`)
    this.name = "FishError"
    this.status = status
  }
}

function failure(response: Response, detail: string) {
  return new FishError(response.status, detail)
}

function apiKey() {
  const key = process.env.FISH_AUDIO_API_KEY
  if (!key) {
    throw new Error("FISH_AUDIO_API_KEY is not set")
  }
  return key
}

// The answers are OpenUI programs: reading their code aloud would be noise, so
// a program is spoken as the strings it carries, like the screen shows them.
export function speakable(text: string) {
  const trimmed = text.trim()
  return isProgram(trimmed) ? readableText(trimmed) : trimmed
}

/**
 * The text read aloud, as mp3. `reference_id` is only sent when a voice is
 * configured: without it Fish Audio speaks with its own default voice.
 */
export async function speak(
  text: string,
  signal?: AbortSignal
): Promise<{ audio: ArrayBuffer; contentType: string }> {
  const body: Record<string, unknown> = { format: "mp3", text }
  const voice = process.env.FISH_AUDIO_VOICE_ID
  if (voice) {
    body.reference_id = voice
  }

  const response = await fetch(TTS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
      model: process.env.FISH_AUDIO_TTS_MODEL || "s3-pro-free",
    },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok) {
    throw failure(response, await response.text())
  }

  return {
    audio: await response.arrayBuffer(),
    contentType: response.headers.get("content-type") ?? "audio/mpeg",
  }
}

/** The dictation of the member, as text. */
export async function transcribe(
  audio: Blob,
  signal?: AbortSignal
): Promise<string> {
  const form = new FormData()
  form.append("audio", audio, "speech.webm")

  const response = await fetch(ASR_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      model: process.env.FISH_AUDIO_ASR_MODEL || "transcribe-2-pro",
    },
    body: form,
    signal,
  })
  if (!response.ok) {
    throw failure(response, await response.text())
  }

  const payload = (await response.json()) as { text?: string }
  return (payload.text ?? "").trim()
}
