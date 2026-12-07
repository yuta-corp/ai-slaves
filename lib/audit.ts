import type { Prisma } from "@/lib/generated/prisma/client"

import { prisma } from "@/lib/prisma"

// The audit trail: what the agent did, with which arguments and with which
// decision. It never carries a token and never the content of an email.
const SECRET_KEYS = new Set([
  "body",
  "content",
  "text",
  "message",
  "snippet",
  "subject",
])

function maskValue(key: string, value: unknown): unknown {
  if (SECRET_KEYS.has(key)) {
    return {
      redacted: true,
      length: typeof value === "string" ? value.length : 0,
    }
  }
  if (key === "to" || key === "cc" || key === "bcc") {
    return { redacted: true, count: Array.isArray(value) ? value.length : 0 }
  }
  if (key === "messageIds" && Array.isArray(value)) {
    return { count: value.length, ids: value.slice(0, 10) }
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return maskArguments(value)
  }
  return value
}

// The arguments of an action, masked: the contents disappear, the shape
// stays so the journal remains readable.
export function maskArguments(input: unknown): Prisma.InputJsonValue {
  if (input === null || typeof input !== "object") {
    return { value: String(input ?? "") }
  }
  if (Array.isArray(input)) {
    return input.map((item) => maskArguments(item))
  }
  const masked: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    masked[key] = maskValue(key, value)
  }
  return masked as Prisma.InputJsonValue
}

export type AuditStatus =
  "executed" | "blocked" | "pending" | "cancelled" | "failed"

export async function logAudit(entry: {
  userId: string
  connector: string
  action: string
  arguments?: unknown
  decision?: unknown
  status: AuditStatus
  result?: unknown
}) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId,
        connector: entry.connector,
        action: entry.action,
        arguments: maskArguments(entry.arguments ?? {}),
        decision: entry.decision
          ? (entry.decision as Prisma.InputJsonValue)
          : undefined,
        status: entry.status,
        result: entry.result
          ? (entry.result as Prisma.InputJsonValue)
          : undefined,
      },
    })
  } catch (error) {
    // The journal must never break the task of the user.
    console.error("audit: failed to write the entry", error)
  }
}
