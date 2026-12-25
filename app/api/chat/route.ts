import type { Prisma } from "@/lib/generated/prisma/client"

import { runAgent, type AgentResult, type AgentStreamEvent } from "@/lib/agent"
import { auth } from "@/lib/auth"
import { canChat } from "@/lib/roles"
import { DEFAULT_NIM_MODEL_ID, findNimModel } from "@/lib/nim-models"
import type { ConnectorId } from "@/lib/connectors/types"
import { prisma } from "@/lib/prisma"
import { formatResults, searchWeb, type WebSource } from "@/lib/tavily"
import { isHttpUrl } from "@/lib/web-sources"

// The signed-in user scopes every read and write. The share header carries
// the tokens of the conversations shared with the user, it grants access to
// those conversations only.
const SHARE_HEADER = "x-chat-share"

// Bound on the context sent to the model and on the history returned to the
// client, so a long conversation cannot blow up the request size.
const MAX_CONTEXT_MESSAGES = 40

type ChatRequestBody = {
  conversationId?: string
  content?: string
  model?: string
  action?: "send" | "regenerate" | "replace"
  targetMessageId?: string
  userMessageId?: string
  /** The user asks for the web: the answer is enriched with fresh sources. */
  search?: boolean
  /** The client reads the answer as it is written (newline-delimited JSON). */
  stream?: boolean
}

type UpdateBody = {
  id?: string
  title?: string
  pinned?: boolean
  archived?: boolean
  share?: boolean
}

type StoredMessage = {
  id: string
  role: "USER" | "ASSISTANT"
  content: string
  createdAt: Date
}

type ConversationRow = {
  id: string
  userId: string
  shareToken: string | null
}

// The question and its answer are written in the same transaction and can
// share a timestamp: the enum order (USER before ASSISTANT) keeps them in
// order, the message id cannot (the client picks the question id).
const oldestFirst = [{ createdAt: "asc" as const }, { role: "asc" as const }]
const newestFirst = [{ createdAt: "desc" as const }, { role: "desc" as const }]

function toNimMessage(message: StoredMessage) {
  return {
    role: message.role === "USER" ? ("user" as const) : ("assistant" as const),
    content: message.content,
  }
}

type Access = {
  userId: string | null
  role: string | null
  shares: string[]
}

async function sessionAccess(request: Request): Promise<Access> {
  const session = await auth.api.getSession({ headers: request.headers })
  return {
    userId: session?.user.id ?? null,
    role: session?.user.role ?? null,
    shares: (request.headers.get(SHARE_HEADER) ?? "")
      .split(",")
      .map((token) => token.trim())
      .filter(Boolean),
  }
}

// The sign-up is open to everybody, but the platform is reserved to the
// members of the company: an administrator grants the role.
type Grant = { ok: true; userId: string } | { ok: false; response: Response }

function authorize(access: Access): Grant {
  if (!access.userId) {
    return {
      ok: false,
      response: Response.json({ error: "not signed in" }, { status: 401 }),
    }
  }
  if (!canChat(access.role)) {
    return {
      ok: false,
      response: Response.json(
        { error: "waiting for an administrator" },
        { status: 403 }
      ),
    }
  }
  return { ok: true, userId: access.userId }
}

function canAccess(conversation: ConversationRow, access: Access) {
  return (
    conversation.userId === access.userId ||
    (conversation.shareToken !== null &&
      access.shares.includes(conversation.shareToken))
  )
}

// The pages of the web search, ready for the model and for the screen. The
// search runs only when the user asks for it, and a failure must not break
// the answer.
async function webSearch(
  question: string,
  signal?: AbortSignal
): Promise<{ text: string; sources: WebSource[] }> {
  try {
    const results = await searchWeb(question, signal)
    if (results.length === 0) {
      return { text: "", sources: [] }
    }
    return {
      text: formatResults(results),
      sources: results
        .filter(({ url }) => isHttpUrl(url))
        .map(({ title, url }) => ({ title, url })),
    }
  } catch (error) {
    console.error("chat: Tavily search failed", error)
    return { text: "", sources: [] }
  }
}

export async function GET(request: Request) {
  const access = await sessionAccess(request)
  const grant = authorize(access)
  if (!grant.ok) {
    return grant.response
  }

  const conversations = await prisma.conversation.findMany({
    where: {
      OR: [
        { userId: grant.userId },
        ...(access.shares.length > 0
          ? [{ shareToken: { in: access.shares } }]
          : []),
      ],
    },
    orderBy: { updatedAt: "desc" },
    include: {
      messages: { orderBy: newestFirst, take: MAX_CONTEXT_MESSAGES },
    },
  })

  // The actions that wait for the confirmation of the owner: the card comes
  // back with the conversation, even after a reload.
  const pendingActions = await prisma.pendingAction.findMany({
    where: {
      userId: grant.userId,
      status: "PENDING",
      conversationId: {
        in: conversations.map((conversation) => conversation.id),
      },
    },
    orderBy: { createdAt: "asc" },
  })

  // The client asks for the conversation a share link points to: the token
  // stays with its owner, the answer is the id of the conversation.
  const requested = new URL(request.url).searchParams.get("share")
  const opened = requested
    ? (conversations.find((c) => c.shareToken === requested)?.id ?? null)
    : null

  return Response.json({
    opened,
    conversations: conversations.map((conversation) => {
      const owned = conversation.userId === grant.userId
      return {
        id: conversation.id,
        title: conversation.title,
        pinned: conversation.pinned,
        archived: conversation.archived,
        updatedAt: conversation.updatedAt,
        // The token of a shared conversation stays with its owner: the
        // recipient must not be able to pass it on.
        shareToken: owned ? conversation.shareToken : null,
        owned,
        messages: conversation.messages.reverse(),
        pendingActions: owned
          ? pendingActions
              .filter((action) => action.conversationId === conversation.id)
              .map((action) => ({
                id: action.id,
                messageId: action.messageId,
                tool: action.tool,
                summary: action.summary,
              }))
          : [],
      }
    }),
  })
}

export async function PATCH(request: Request) {
  const access = await sessionAccess(request)
  const grant = authorize(access)
  if (!grant.ok) {
    return grant.response
  }

  let body: UpdateBody
  try {
    body = (await request.json()) as UpdateBody
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 })
  }
  if (!body.id) {
    return Response.json({ error: "id is required" }, { status: 400 })
  }

  const existing = await prisma.conversation.findUnique({
    where: { id: body.id },
  })
  // Only the owner changes the conversation: a share token grants reading and
  // chatting, not renaming or archiving it.
  if (!existing || existing.userId !== grant.userId) {
    return Response.json({ error: "conversation not found" }, { status: 404 })
  }

  const updated = await prisma.conversation.update({
    where: { id: body.id },
    data: {
      ...(body.title ? { title: body.title.slice(0, 60) } : {}),
      ...(typeof body.pinned === "boolean" ? { pinned: body.pinned } : {}),
      ...(typeof body.archived === "boolean"
        ? { archived: body.archived }
        : {}),
      ...(body.share && !existing.shareToken
        ? { shareToken: crypto.randomUUID() }
        : {}),
      // The owner can revoke a share: the link stops working at once.
      ...(body.share === false && existing.shareToken
        ? { shareToken: null }
        : {}),
    },
  })

  return Response.json({
    id: updated.id,
    title: updated.title,
    pinned: updated.pinned,
    archived: updated.archived,
    shareToken: updated.shareToken,
  })
}

export async function DELETE(request: Request) {
  const access = await sessionAccess(request)
  const grant = authorize(access)
  if (!grant.ok) {
    return grant.response
  }
  const conversationId = new URL(request.url).searchParams.get("id")
  if (!conversationId) {
    return Response.json({ error: "id is required" }, { status: 400 })
  }

  // Only the owner can delete a conversation.
  const deleted = await prisma.conversation.deleteMany({
    where: { id: conversationId, userId: grant.userId },
  })
  if (deleted.count === 0) {
    return Response.json({ error: "conversation not found" }, { status: 404 })
  }

  return Response.json({ deleted: true })
}

export async function POST(request: Request) {
  const access = await sessionAccess(request)
  const grant = authorize(access)
  if (!grant.ok) {
    return grant.response
  }
  const userId = grant.userId

  let body: ChatRequestBody
  try {
    body = (await request.json()) as ChatRequestBody
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 })
  }

  const requestedModel = body.model?.trim()
  if (requestedModel && !findNimModel(requestedModel)) {
    return Response.json(
      { error: `unknown model: ${requestedModel}` },
      { status: 400 }
    )
  }
  const model =
    findNimModel(requestedModel) ??
    findNimModel(process.env.NVIDIA_NIM_MODEL) ??
    findNimModel(DEFAULT_NIM_MODEL_ID)
  if (!model) {
    return Response.json({ error: "no chat model available" }, { status: 500 })
  }

  const action = body.action ?? "send"
  const conversationId = body.conversationId?.trim()
  const conversation = conversationId
    ? await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: { messages: { orderBy: oldestFirst } },
      })
    : null

  // An unknown id is a conversation the client creates on the fly (it picks
  // the id); an existing one must belong to the user or be shared with them.
  if (conversation && !canAccess(conversation, access)) {
    return Response.json({ error: "conversation not found" }, { status: 404 })
  }

  // A share link grants reading and chatting, never rewriting the history of
  // the owner.
  if (
    conversation &&
    (action === "replace" || action === "regenerate") &&
    conversation.userId !== grant.userId
  ) {
    return Response.json({ error: "conversation not found" }, { status: 404 })
  }

  const messages = conversation?.messages ?? []
  let question = body.content?.trim() ?? ""
  let history: StoredMessage[]
  let staleMessageIds: string[] = []
  let createUserMessage = true
  let questionMessageId = ""

  if (action === "regenerate") {
    if (!conversation || !body.targetMessageId) {
      return Response.json({ error: "nothing to regenerate" }, { status: 400 })
    }
    const targetIndex = messages.findIndex(
      (message) => message.id === body.targetMessageId
    )
    if (targetIndex === -1) {
      return Response.json({ error: "message not found" }, { status: 404 })
    }
    let questionIndex = -1
    for (let i = targetIndex - 1; i >= 0; i--) {
      if (messages[i].role === "USER") {
        questionIndex = i
        break
      }
    }
    if (questionIndex === -1) {
      return Response.json({ error: "nothing to regenerate" }, { status: 400 })
    }
    question = messages[questionIndex].content
    questionMessageId = messages[questionIndex].id
    history = messages.slice(0, questionIndex + 1)
    staleMessageIds = messages
      .slice(questionIndex + 1)
      .map((message) => message.id)
    createUserMessage = false
  } else if (action === "replace") {
    const targetIndex = body.targetMessageId
      ? messages.findIndex((message) => message.id === body.targetMessageId)
      : -1
    if (targetIndex === -1) {
      // The question was never stored (the previous attempt failed): keep the
      // conversation and append the new one.
      history = messages
    } else {
      history = messages.slice(0, targetIndex)
      staleMessageIds = messages.slice(targetIndex).map((message) => message.id)
    }
  } else {
    if (!question) {
      return Response.json({ error: "content is required" }, { status: 400 })
    }
    history = messages
  }

  if (action !== "regenerate" && !question) {
    return Response.json({ error: "content is required" }, { status: 400 })
  }

  // The exchange lands in the database in one transaction: a failed call
  // leaves no orphan row.
  const persist = async (result: AgentResult, sources: WebSource[]) => {
    const { content: reply, reasoning, steps, pending } = result
    const persisted = await prisma.$transaction(async (tx) => {
      const target =
        conversation ??
        (await tx.conversation.create({
          data: {
            id: conversationId || undefined,
            userId,
            title: question.slice(0, 60),
          },
        }))

      if (staleMessageIds.length > 0) {
        await tx.message.deleteMany({
          where: { id: { in: staleMessageIds } },
        })
      }

      let userMessageId = ""
      if (createUserMessage) {
        const userMessage = await tx.message.create({
          data: {
            id: body.userMessageId || undefined,
            conversationId: target.id,
            role: "USER",
            content: question,
          },
        })
        userMessageId = userMessage.id
      } else {
        userMessageId = questionMessageId
      }

      const assistant = await tx.message.create({
        data: {
          conversationId: target.id,
          role: "ASSISTANT",
          content: reply,
          sources:
            sources.length > 0 ? (sources as Prisma.InputJsonValue) : undefined,
        },
      })

      await tx.conversation.update({
        where: { id: target.id },
        data: { updatedAt: new Date() },
      })

      // The action that waits for the confirmation of the user: the card
      // hangs on the answer that asked for it. Only the owner of the
      // conversation holds such a card.
      let pendingActionId: string | null = null
      if (pending && target.userId === userId) {
        const row = await tx.pendingAction.create({
          data: {
            userId,
            conversationId: target.id,
            messageId: assistant.id,
            tool: pending.tool,
            arguments: pending.arguments as Prisma.InputJsonValue,
            summary: pending.summary as Prisma.InputJsonValue,
          },
        })
        pendingActionId = row.id
      }

      return {
        conversationId: target.id,
        messageId: assistant.id,
        userMessageId,
        pendingActionId,
      }
    })

    return {
      ...persisted,
      reply,
      reasoning,
      steps,
      sources,
      pending: pending
        ? {
            id: persisted.pendingActionId,
            tool: pending.tool,
            summary: pending.summary,
          }
        : null,
    }
  }

  const plan = async (onEvent?: (event: AgentStreamEvent) => void) => {
    const search =
      body.search === true
        ? await webSearch(question, request.signal)
        : { text: "", sources: [] as WebSource[] }
    const context = [
      ...history.map(toNimMessage),
      ...(createUserMessage
        ? [{ role: "user" as const, content: question }]
        : []),
    ]
    // The connectors the member connected: the agent only knows their tools.
    // A shared conversation grants reading and chatting, never acting: the
    // agent of a shared thread has no tool and no action waits there.
    const google = await prisma.googleConnection.findUnique({
      where: { userId },
    })
    const owned = !conversation || conversation.userId === userId
    const connectors: ConnectorId[] =
      owned && google && !google.revokedAt ? ["gmail", "drive"] : []
    const result = await runAgent({
      model: { id: model.id, maxTokens: model.maxTokens },
      question,
      messages: context.slice(-MAX_CONTEXT_MESSAGES),
      userId,
      conversationId: conversation?.id ?? conversationId ?? "",
      connectors,
      webSources: search.text || undefined,
      onEvent,
      signal: request.signal,
    })
    return { result, sources: search.sources }
  }

  // Without the stream the route answers the whole exchange at once: a
  // script or a test reads it like before.
  if (body.stream !== true) {
    let outcome: Awaited<ReturnType<typeof plan>>
    try {
      outcome = await plan()
    } catch (error) {
      // The upstream detail can contain account information: keep it server
      // side.
      console.error("chat: the request failed", error)
      return Response.json(
        { error: "the model request failed, try again" },
        { status: 502 }
      )
    }
    try {
      return Response.json(await persist(outcome.result, outcome.sources))
    } catch (error) {
      console.error("chat: failed to persist the exchange", error)
      return Response.json(
        { error: "the exchange could not be saved" },
        { status: 500 }
      )
    }
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true
      const send = (event: unknown) => {
        if (!open) {
          return
        }
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
        } catch {
          open = false
        }
      }
      const close = () => {
        if (!open) {
          return
        }
        open = false
        try {
          controller.close()
        } catch {
          // The client closed the stream first.
        }
      }
      request.signal.addEventListener("abort", close, { once: true })
      try {
        const outcome = await plan((event) => send(event))
        let payload
        try {
          payload = await persist(outcome.result, outcome.sources)
        } catch (error) {
          console.error("chat: failed to persist the exchange", error)
          send({
            type: "error",
            message: "the exchange could not be saved",
          })
          return
        }
        send({ type: "done", payload })
      } catch (error) {
        if (!request.signal.aborted) {
          console.error("chat: the stream failed", error)
          send({
            type: "error",
            message: "the model request failed, try again",
          })
        }
      } finally {
        request.signal.removeEventListener("abort", close)
        close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  })
}
