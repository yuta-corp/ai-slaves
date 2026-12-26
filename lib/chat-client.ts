import type { ActionSummary } from "@/lib/connectors/types"
import type { AgentStep } from "@/lib/agent-types"
import type { WebSource } from "@/lib/tavily"

const SHARE_KEY = "ai-slaves:shares"

// The payload that closes a streamed exchange, and the events of the
// newline-delimited JSON stream the chat route answers with.
export type ChatResponse = {
  conversationId: string
  messageId: string
  userMessageId: string
  reply: string
  reasoning: string | null
  steps: AgentStep[]
  sources: WebSource[]
  pending: {
    id: string | null
    tool: string
    summary: ActionSummary
  } | null
}

export type ChatStreamEvent =
  | { type: "delta"; text: string }
  | { type: "reset" }
  | { type: "done"; payload: ChatResponse }
  | { type: "error"; message: string }

// Reads the stream line by line and hands every event to the caller. The
// answer of the route is newline-delimited JSON: one event per line.
export async function readChatStream(
  response: Response,
  onEvent: (event: ChatStreamEvent) => void
): Promise<void> {
  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error("the response has no body")
  }
  const decoder = new TextDecoder()
  let buffer = ""
  while (true) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    buffer += decoder.decode(value, { stream: true })
    let newline = buffer.indexOf("\n")
    while (newline >= 0) {
      const line = buffer.slice(0, newline)
      buffer = buffer.slice(newline + 1)
      if (line.trim()) {
        onEvent(JSON.parse(line) as ChatStreamEvent)
      }
      newline = buffer.indexOf("\n")
    }
  }
  buffer += decoder.decode()
  if (buffer.trim()) {
    onEvent(JSON.parse(buffer) as ChatStreamEvent)
  }
}

// Tokens of the conversations shared with this browser.
export function getShareTokens(): string[] {
  const stored = window.localStorage.getItem(SHARE_KEY)
  if (!stored) {
    return []
  }
  try {
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed)
      ? parsed.filter((t) => typeof t === "string")
      : []
  } catch {
    return []
  }
}

export function rememberShareToken(token: string) {
  const shares = new Set(getShareTokens())
  shares.add(token)
  window.localStorage.setItem(SHARE_KEY, JSON.stringify([...shares]))
}

// The signed-in user is identified by the session cookie: only the share
// tokens travel in a header.
export function chatHeaders(): HeadersInit {
  const shares = getShareTokens()
  return shares.length > 0 ? { "X-Chat-Share": shares.join(",") } : {}
}
