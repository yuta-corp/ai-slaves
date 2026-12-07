import type { z } from "zod"

// The four levels of risk: the registry is the source of truth, the model
// never decides the risk of an action on its own.
export type Risk = "read" | "write_safe" | "write_sensitive" | "destructive"

export type ConnectorId =
  "gmail" | "drive" | "github" | "vercel" | "neon" | "prospection"

export type AuthKind = "oauth" | "api_key"

export type ConnectorAuth = {
  kind: AuthKind
  /** The OAuth scopes the connector asks the user for. */
  scopes?: string[]
  /** The environment variables the connector reads on the server. */
  env?: string[]
  /** The account the member connects (several connectors share one). */
  provider?: "google"
}

export type ActionContext = {
  userId: string
  conversationId: string
}

// The detail the confirmation card shows to the user.
export type ActionSummary =
  | { kind: "send_email"; to: string[]; subject: string; body: string }
  | { kind: "create_draft"; to: string[]; subject: string; body: string }
  | {
      kind: "label_emails"
      messageIds: string[]
      addLabelIds: string[]
      removeLabelIds: string[]
    }
  | { kind: "create_doc"; title: string; content: string }

export type ActionDefinition = {
  /** The name the model calls: it is unique across the whole registry. */
  id: string
  connector: ConnectorId
  description: string
  inputSchema: z.ZodType
  risk: Risk
  handler: (ctx: ActionContext, input: unknown) => Promise<unknown>
  /** The detail of the action, when it needs a confirmation. */
  summary?: (input: unknown) => ActionSummary
}

export type ConnectorDefinition = {
  id: ConnectorId
  name: string
  description: string
  auth: ConnectorAuth
  /** A planned connector is not offered to the model yet. */
  status: "available" | "planned"
  actions: ActionDefinition[]
}

// The risk grows from one level to the next.
const ORDER: Record<Risk, number> = {
  read: 0,
  write_safe: 1,
  write_sensitive: 2,
  destructive: 3,
}

export function escalate(risk: Risk, minimum: Risk): Risk {
  return ORDER[risk] >= ORDER[minimum] ? risk : minimum
}

// True when the risk is at least the given level: the gate of the
// confirmation catches the sensitive writes and the destructive actions.
export function atLeast(risk: Risk, minimum: Risk) {
  return ORDER[risk] >= ORDER[minimum]
}
