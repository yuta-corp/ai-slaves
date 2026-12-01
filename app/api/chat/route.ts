import { chatCompletion } from "@/lib/nim"
import { DEFAULT_NIM_MODEL_ID, findNimModel } from "@/lib/nim-models"
import { prisma } from "@/lib/prisma"

const SYSTEM_PROMPT =
  "You are the assistant of AI Slaves, Utah Corporation's internal AI platform. Answer clearly and concisely."

type ChatRequestBody = {
  conversationId?: string
  content?: string
  model?: string
}

export async function POST(request: Request) {
  let body: ChatRequestBody
  try {
    body = (await request.json()) as ChatRequestBody
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 })
  }

  const content = body.content?.trim()
  if (!content) {
    return Response.json({ error: "content is required" }, { status: 400 })
  }

  const modelId =
    body.model || process.env.NVIDIA_NIM_MODEL || DEFAULT_NIM_MODEL_ID
  const model = findNimModel(modelId)
  if (!model) {
    return Response.json(
      { error: `unknown model: ${modelId}` },
      { status: 400 }
    )
  }

  const existing = body.conversationId
    ? await prisma.conversation.findUnique({
        where: { id: body.conversationId },
        include: { messages: { orderBy: { createdAt: "asc" } } },
      })
    : null

  if (body.conversationId && !existing) {
    return Response.json({ error: "conversation not found" }, { status: 404 })
  }

  const conversation =
    existing ??
    (await prisma.conversation.create({
      data: { title: content.slice(0, 60) },
    }))

  await prisma.message.create({
    data: { conversationId: conversation.id, role: "USER", content },
  })

  const history = [
    ...(existing?.messages ?? []),
    { role: "user" as const, content },
  ]

  try {
    const { content: reply } = await chatCompletion({
      model: model.id,
      maxTokens: model.maxTokens,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.map((message) => ({
          role:
            message.role === "USER"
              ? ("user" as const)
              : ("assistant" as const),
          content: message.content,
        })),
      ],
    })

    await prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: "ASSISTANT",
        content: reply,
      },
    })

    return Response.json({ conversationId: conversation.id, reply })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "NVIDIA NIM request failed"
    return Response.json({ error: message }, { status: 502 })
  }
}
