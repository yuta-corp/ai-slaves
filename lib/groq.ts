// Groq transcribes the dictation of the member: near-instant Whisper over an
// OpenAI-compatible endpoint. The key lives in the environment of the server,
// the browser never sees it.

const TRANSCRIPTIONS_URL = "https://api.groq.com/openai/v1/audio/transcriptions"

// The upstream detail can carry account information: the server logs it, the
// browser only ever receives the message of the error. The status stays on
// the error so a route can tell a bad key from an outage.
export class GroqError extends Error {
  readonly status: number

  constructor(status: number, detail: string) {
    super(`Groq request failed (${status}): ${detail.slice(0, 300)}`)
    this.name = "GroqError"
    this.status = status
  }
}

function apiKey() {
  const key = process.env.GROQ_API_KEY
  if (!key) {
    throw new Error("GROQ_API_KEY is not set")
  }
  return key
}

/**
 * The dictation of the member, as text. The file keeps the name the browser
 * gave it (webm, m4a…): Groq reads the format from it.
 */
export async function transcribe(
  audio: Blob,
  signal?: AbortSignal
): Promise<string> {
  const form = new FormData()
  form.append("file", audio, audio instanceof File ? audio.name : "speech.webm")
  form.append("model", process.env.GROQ_STT_MODEL || "whisper-large-v3-turbo")
  form.append("temperature", "0")

  const response = await fetch(TRANSCRIPTIONS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}` },
    body: form,
    signal,
  })
  if (!response.ok) {
    throw new GroqError(response.status, await response.text())
  }

  const payload = (await response.json()) as { text?: string }
  return (payload.text ?? "").trim()
}
