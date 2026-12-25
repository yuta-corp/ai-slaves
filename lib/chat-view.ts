import type { Thread, Turn } from "@/components/chat-03/conversation"
import type { ActionSummary } from "@/lib/connectors/types"
import { isProgram } from "@/lib/openui-program"
import { readSources, type WebSource } from "@/lib/web-sources"

export type StoredConversation = {
  id: string
  title: string
  pinned: boolean
  archived: boolean
  updatedAt: string
  shareToken: string | null
  owned: boolean
  messages: {
    id: string
    role: "USER" | "ASSISTANT"
    content: string
    createdAt: string
    /** The pages the web search gave the model, null when there were none. */
    sources?: WebSource[] | null
  }[]
  /** The actions that wait for the confirmation of the user. */
  pendingActions?: {
    id: string
    messageId: string
    tool: string
    summary: ActionSummary
  }[]
}

const day = 24 * 60 * 60 * 1000

export function groupOf(date: Date): Thread["group"] {
  const age = Date.now() - date.getTime()
  if (age < day) {
    return "today"
  }
  if (age < 2 * day) {
    return "yesterday"
  }
  return "week"
}

export function formatUpdated(date: Date): string {
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000)
  if (minutes < 1) {
    return "now"
  }
  if (minutes < 60) {
    return `${minutes}m`
  }
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `${hours}h`
  }
  return `${Math.floor(hours / 24)}d`
}

export function toTurn(message: StoredConversation["messages"][number]): Turn {
  return {
    id: message.id,
    role: message.role === "USER" ? "user" : "assistant",
    text: message.content,
    messageId: message.id,
    day: groupOf(new Date(message.createdAt)),
    sources: readSources(message.sources),
  }
}

// The answers are OpenUI programs: the sidebar shows the first text they
// carry instead of the code.
export function previewOf(text: string) {
  if (!isProgram(text)) {
    return text.slice(0, 80)
  }
  // The title of the program comes first; any other string is a fallback.
  const title = text.match(
    /(?:TextContent|CardHeader|InlineHeader)\(\s*"((?:[^"\\]|\\.)*)"/
  )
  const label = title ?? text.match(/"((?:[^"\\]|\\.)*)"/)
  return label ? label[1].replace(/\\"/g, '"') : text.slice(0, 80)
}

export function toThread(conversation: StoredConversation): Thread {
  const turns = conversation.messages.map(toTurn)
  // The card of confirmation hangs on the answer that asked for the action.
  for (const action of conversation.pendingActions ?? []) {
    const turn = turns.find((item) => item.messageId === action.messageId)
    if (turn) {
      turn.pending = {
        id: action.id,
        tool: action.tool,
        summary: action.summary,
      }
    }
  }
  const last = turns[turns.length - 1]
  return {
    id: conversation.id,
    title: conversation.title,
    preview: last ? previewOf(last.text) : "",
    updated: formatUpdated(new Date(conversation.updatedAt)),
    group: groupOf(new Date(conversation.updatedAt)),
    pinned: conversation.pinned,
    archived: conversation.archived,
    owned: conversation.owned,
    turns,
  }
}
