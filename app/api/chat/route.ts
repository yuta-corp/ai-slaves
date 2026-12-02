import { chatCompletion } from "@/lib/nim"
import { DEFAULT_NIM_MODEL_ID, findNimModel } from "@/lib/nim-models"
import { prisma } from "@/lib/prisma"

const SYSTEM_PROMPT =
  "You are the assistant of AI Slaves, Utah Corporation's internal AI platform. Answer clearly and concisely."

type ChatRequestBody = {
  conversationId?: string
  token?: string
  content?: string
  model?: string
  action?: "send" | "regenerate" | "replace"
  targetMessageId?: string
  userMessageId?: string
}

type StoredMessage = {
  id: string
  role: "USER" | "ASSISTANT"
  content: string
}

const messageOrder = [{ createdAt: "asc" as const }, { id: "asc" as const }]

function toNimMessage(message: StoredMessage) {
  return {
    role: message.role === "USER" ? ("user" as const) : ("assistant" as const),
    content: message.content,
  }
}

export async function POST(request: Request) {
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
        include: { messages: { orderBy: messageOrder } },
      })
    : null

  // The token proves the caller owns the conversation: a conversation id alone
  // is not enough to read or extend it.
  if (conversationId && (!conversation || conversation.token !== body.token)) {
    return Response.json({ error: "conversation not found" }, { status: 404 })
  }

  const messages = conversation?.messages ?? []
  let question = body.content?.trim() ?? ""
  let history: StoredMessage[]
  let staleMessageIds: string[] = []
  let createUserMessage = true
  let regeneratedUserMessageId: string | undefined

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
    history = messages.slice(0, questionIndex + 1)
    staleMessageIds = messages
      .slice(questionIndex + 1)
      .map((message) => message.id)
    createUserMessage = false
    regeneratedUserMessageId = messages[questionIndex].id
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

  let reply: string
  let reasoning: string | null
  try {
    const result = await chatCompletion({
      model: model.id,
      maxTokens: model.maxTokens,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.map(toNimMessage),
        ...(createUserMessage
          ? [{ role: "user" as const, content: question }]
          : []),
      ],
    })
    reply = result.content
    reasoning = result.reasoning
  } catch (error) {
    // The upstream detail can contain account information: keep it server side.
    console.error("chat: NVIDIA NIM request failed", error)
    return Response.json(
      { error: "the model request failed, try again" },
      { status: 502 }
    )
  }

  try {
    const persisted = await prisma.$transaction(async (tx) => {
      const target =
        conversation ??
        (await tx.conversation.create({
          data: { title: question.slice(0, 60) },
        }))

      if (staleMessageIds.length > 0) {
        await tx.message.deleteMany({
          where: { id: { in: staleMessageIds } },
        })
      }

      if (createUserMessage) {
        const userMessage = await tx.message.create({
          data: {
            id: body.userMessageId || undefined,
            conversationId: target.id,
            role: "USER",
            content: question,
          },
        })
        regeneratedUserMessageId = userMessage.id
      }

      const assistant = await tx.message.create({
        data: {
          conversationId: target.id,
          role: "ASSISTANT",
          content: reply,
        },
      })

      await tx.conversation.update({
        where: { id: target.id },
        data: { updatedAt: new Date() },
      })

      return {
        conversationId: target.id,
        token: target.token,
        messageId: assistant.id,
        userMessageId: regeneratedUserMessageId ?? "",
      }
    })

    return Response.json({ ...persisted, reply, reasoning })
  } catch (error) {
    console.error("chat: failed to persist the exchange", error)
    return Response.json(
      { error: "the exchange could not be saved" },
      { status: 500 }
    )
  }
}
