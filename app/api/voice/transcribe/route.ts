import { auth } from "@/lib/auth"
import { FishError, transcribe } from "@/lib/fish"
import { canChat } from "@/lib/roles"

// The recording is bounded: a dictation is a question, not a meeting.
const MAX_AUDIO = 10 * 1024 * 1024
// The multipart envelope adds a few hundred bytes around the audio.
const MAX_FORM = MAX_AUDIO + 512 * 1024

type FormResult =
  { ok: true; form: FormData } | { ok: false; reason: "invalid" | "too-large" }

// The body is read with a cap instead of being buffered whole by formData():
// an authenticated member cannot make the server hold an unbounded upload.
async function readForm(request: Request): Promise<FormResult> {
  const declared = Number(request.headers.get("content-length") ?? 0)
  if (Number.isFinite(declared) && declared > MAX_FORM) {
    return { ok: false, reason: "too-large" }
  }
  const contentType = request.headers.get("content-type") ?? ""
  if (!contentType || !request.body) {
    return { ok: false, reason: "invalid" }
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) {
        break
      }
      size += value.byteLength
      if (size > MAX_FORM) {
        await reader.cancel()
        return { ok: false, reason: "too-large" }
      }
      chunks.push(value)
    }
    const form = await new Response(new Blob(chunks as BlobPart[]), {
      headers: { "content-type": contentType },
    }).formData()
    return { ok: true, form }
  } catch {
    return { ok: false, reason: "invalid" }
  }
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    return Response.json({ error: "not signed in" }, { status: 401 })
  }
  if (!canChat(session.user.role)) {
    return Response.json({ error: "forbidden" }, { status: 403 })
  }
  if (!process.env.FISH_AUDIO_API_KEY) {
    return Response.json(
      { error: "the voice is not configured" },
      { status: 503 }
    )
  }

  const result = await readForm(request)
  if (!result.ok) {
    return result.reason === "too-large"
      ? Response.json({ error: "the recording is too long" }, { status: 413 })
      : Response.json(
          { error: "expected a form carrying the audio" },
          { status: 400 }
        )
  }

  const audio = result.form.get("audio")
  if (!(audio instanceof Blob) || audio.size === 0) {
    return Response.json({ error: "audio is required" }, { status: 400 })
  }
  if (audio.size > MAX_AUDIO) {
    return Response.json(
      { error: "the recording is too long" },
      { status: 413 }
    )
  }

  try {
    const text = await transcribe(audio, request.signal)
    return Response.json({ text })
  } catch (error) {
    console.error("voice: the transcription failed", error)
    if (error instanceof FishError && error.status === 402) {
      return Response.json(
        { error: "Dictation needs credit on the Fish Audio account." },
        { status: 503 }
      )
    }
    return Response.json(
      { error: "the recording could not be transcribed" },
      { status: 502 }
    )
  }
}
