import { auth } from "@/lib/auth"
import { FishError, speak, speakable } from "@/lib/fish"
import { canChat } from "@/lib/roles"

// The answer is read aloud. The text is bounded: a dictation is a question,
// not a book, and the voice is a convenience rather than a reading room.
const MAX_TEXT = 5000
const MAX_BODY = 64 * 1024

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

  const declared = Number(request.headers.get("content-length") ?? 0)
  if (Number.isFinite(declared) && declared > MAX_BODY) {
    return Response.json({ error: "the text is too long" }, { status: 413 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 })
  }
  const raw =
    body && typeof body === "object" && "text" in body
      ? (body as { text?: unknown }).text
      : undefined
  if (typeof raw !== "string" || !raw.trim()) {
    return Response.json({ error: "text is required" }, { status: 400 })
  }

  const text = speakable(raw)
  if (!text) {
    return Response.json({ error: "text is required" }, { status: 400 })
  }

  try {
    const { audio, contentType } = await speak(
      text.slice(0, MAX_TEXT),
      request.signal
    )
    return new Response(audio, {
      headers: {
        "Content-Type": contentType,
        // The audio is produced on the fly: caching it would keep an answer of
        // a conversation on a shared edge.
        "Cache-Control": "no-store",
      },
    })
  } catch (error) {
    console.error("voice: the speech failed", error)
    if (error instanceof FishError && error.status === 402) {
      return Response.json(
        { error: "The voice needs credit on the Fish Audio account." },
        { status: 503 }
      )
    }
    return Response.json(
      { error: "the speech could not be generated" },
      { status: 502 }
    )
  }
}
