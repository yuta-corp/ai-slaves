import type { Prisma } from "@/lib/generated/prisma/client"

import { agentSystemPrompt, toolResult } from "@/lib/agent"
import { logAudit } from "@/lib/audit"
import { auth } from "@/lib/auth"
import { actionById } from "@/lib/connectors/registry"
import { executeAction } from "@/lib/executor"
import { chatCompletion, type NimMessage } from "@/lib/nim"
import { DEFAULT_NIM_MODEL_ID, findNimModel } from "@/lib/nim-models"
import { prisma } from "@/lib/prisma"
import { canChat } from "@/lib/roles"

// The context sent to the model for the summary stays bounded, like the one
// of the chat.
const MAX_CONTEXT_MESSAGES = 40

type ActionBody = {
  actionId?: string
  decision?: "confirm" | "cancel" | "modify"
  arguments?: unknown
}

function toNimMessage(message: {
  role: "USER" | "ASSISTANT"
  content: string
}): NimMessage {
  return {
    role: message.role === "USER" ? "user" : "assistant",
    content: message.content,
  }
}

// The confirmation of an action: the user confirms, modifies or cancels it.
// Only the owner of the conversation can do it, and the row is claimed once:
// an action never runs twice.
export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    return Response.json({ error: "not signed in" }, { status: 401 })
  }
  // A member whose access was revoked does not reach the actions either.
  if (!canChat(session.user.role)) {
    return Response.json({ error: "forbidden" }, { status: 403 })
  }
  const userId = session.user.id

  let body: ActionBody
  try {
    body = (await request.json()) as ActionBody
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 })
  }
  if (!body.actionId || !body.decision) {
    return Response.json(
      { error: "actionId and decision are required" },
      { status: 400 }
    )
  }

  const pending = await prisma.pendingAction.findUnique({
    where: { id: body.actionId },
  })
  // The owner of the conversation confirms: a shared link never triggers an
  // action.
  if (!pending || pending.userId !== userId) {
    return Response.json({ error: "action not found" }, { status: 404 })
  }
  if (pending.status !== "PENDING") {
    return Response.json(
      { error: "this action was already handled" },
      { status: 409 }
    )
  }

  const action = actionById(pending.tool)
  if (!action) {
    return Response.json({ error: "unknown action" }, { status: 400 })
  }

  if (body.decision === "cancel") {
    const cancelled = await prisma.pendingAction.updateMany({
      where: { id: pending.id, userId, status: "PENDING" },
      data: { status: "CANCELLED" },
    })
    if (cancelled.count === 0) {
      return Response.json(
        { error: "this action was already handled" },
        { status: 409 }
      )
    }
    const reply = "Action cancelled. Nothing was sent."
    await logAudit({
      userId,
      connector: action.connector,
      action: pending.tool,
      arguments: pending.arguments,
      status: "cancelled",
      result: { reason: "The member cancelled the action." },
    })
    const message = await prisma.message.create({
      data: {
        conversationId: pending.conversationId,
        role: "ASSISTANT",
        content: reply,
      },
    })
    await prisma.conversation.update({
      where: { id: pending.conversationId },
      data: { updatedAt: new Date() },
    })
    return Response.json({ status: "cancelled", reply, messageId: message.id })
  }

  if (body.decision === "modify") {
    if (!action.summary) {
      return Response.json(
        { error: "this action cannot be modified" },
        { status: 400 }
      )
    }
    const parsed = action.inputSchema.safeParse(body.arguments)
    if (!parsed.success) {
      return Response.json(
        { error: "the new arguments do not match the action" },
        { status: 400 }
      )
    }
    const summary = action.summary(parsed.data)
    await prisma.pendingAction.update({
      where: { id: pending.id },
      data: {
        arguments: parsed.data as Prisma.InputJsonValue,
        summary: summary as Prisma.InputJsonValue,
      },
    })
    return Response.json({ status: "pending", summary })
  }

  // The confirmation claims the row: the second click finds nothing to do.
  const claimed = await prisma.pendingAction.updateMany({
    where: { id: pending.id, userId, status: "PENDING" },
    data: { status: "EXECUTING", executedAt: new Date() },
  })
  if (claimed.count === 0) {
    return Response.json(
      { error: "this action was already handled" },
      { status: 409 }
    )
  }

  const outcome = await executeAction({
    userId,
    conversationId: pending.conversationId,
    actionId: pending.tool,
    input: pending.arguments,
    confirmed: true,
  })

  await prisma.pendingAction.update({
    where: { id: pending.id },
    data: {
      status: outcome.status === "executed" ? "EXECUTED" : "FAILED",
    },
  })

  // The model reads the result and writes the summary of the action.
  const history = await prisma.message.findMany({
    where: { conversationId: pending.conversationId },
    orderBy: [{ createdAt: "asc" }, { role: "asc" }],
  })
  const callId = `call_${pending.id}`
  const messages: NimMessage[] = [
    ...history.slice(-MAX_CONTEXT_MESSAGES).map(toNimMessage),
    {
      role: "assistant",
      content: null,
      tool_calls: [
        {
          id: callId,
          type: "function",
          function: {
            name: pending.tool,
            arguments: JSON.stringify(pending.arguments),
          },
        },
      ],
    },
    {
      role: "tool",
      content:
        outcome.status === "executed"
          ? toolResult(outcome.output)
          : `The action did not run: ${outcome.status === "pending" ? "the action was not confirmed" : outcome.reason}`,
      tool_call_id: callId,
    },
  ]

  let reply = "The action could not be completed."
  try {
    const model =
      findNimModel(process.env.NVIDIA_NIM_MODEL) ??
      findNimModel(DEFAULT_NIM_MODEL_ID)
    if (model) {
      const completion = await chatCompletion({
        model: model.id,
        maxTokens: model.maxTokens,
        messages: [
          { role: "system", content: agentSystemPrompt() },
          ...messages,
        ],
      })
      reply = completion.content || reply
    }
  } catch (error) {
    console.error("chat action: the summary failed", error)
  }

  const message = await prisma.message.create({
    data: {
      conversationId: pending.conversationId,
      role: "ASSISTANT",
      content: reply,
    },
  })
  await prisma.conversation.update({
    where: { id: pending.conversationId },
    data: { updatedAt: new Date() },
  })

  return Response.json({
    status: outcome.status === "executed" ? "executed" : "failed",
    reply,
    messageId: message.id,
  })
}
