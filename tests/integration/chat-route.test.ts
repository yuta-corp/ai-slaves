import { afterEach, describe, expect, it, vi } from "vitest"

const hasDb = Boolean(process.env.DATABASE_URL)

function chatRequest(body: unknown) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

function mockNimReply(content: string) {
  const fetchMock = vi.fn<
    (url: string, init: RequestInit) => Promise<Response>
  >(
    async () =>
      new Response(
        JSON.stringify({
          model: "nvidia/nemotron-3-nano-30b-a3b",
          choices: [{ message: { content } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
  )
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

describe.skipIf(!hasDb)("POST /api/chat", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("persists the question and the answer", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const response = await POST(chatRequest({ content: "Hello" }))
    expect(response.status).toBe(200)

    const payload = (await response.json()) as {
      conversationId: string
      reply: string
    }
    expect(payload.reply).toBe("Bonjour")

    const conversation = await prisma.conversation.findUnique({
      where: { id: payload.conversationId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    })
    expect(
      conversation?.messages.map((message) => [message.role, message.content])
    ).toEqual([
      ["USER", "Hello"],
      ["ASSISTANT", "Bonjour"],
    ])

    await prisma.conversation.delete({ where: { id: payload.conversationId } })
  })

  it("keeps the conversation history for the next question", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockNimReply("Again")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const first = (await (
      await POST(chatRequest({ content: "Hello" }))
    ).json()) as { conversationId: string }
    await POST(
      chatRequest({ conversationId: first.conversationId, content: "Again" })
    )

    const request = fetchMock.mock.calls[1]
    const body = JSON.parse(request[1].body as string) as {
      messages: { role: string; content: string }[]
    }
    expect(body.messages.map((message) => message.content)).toEqual([
      "You are the assistant of AI Slaves, Utah Corporation's internal AI platform. Answer clearly and concisely.",
      "Hello",
      "Again",
      "Again",
    ])

    await prisma.conversation.delete({ where: { id: first.conversationId } })
  })

  it("rejects an empty message", async () => {
    const { POST } = await import("@/app/api/chat/route")

    const response = await POST(chatRequest({ content: "   " }))

    expect(response.status).toBe(400)
  })

  it("uses the model requested by the client", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const response = await POST(
      chatRequest({
        content: "Hello",
        model: "nvidia/nemotron-3.5-lightning-30b-a3b",
      })
    )
    expect(response.status).toBe(200)

    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string) as {
      model: string
    }
    expect(body.model).toBe("nvidia/nemotron-3.5-lightning-30b-a3b")

    const payload = (await response.json()) as { conversationId: string }
    await prisma.conversation.delete({ where: { id: payload.conversationId } })
  })

  it("rejects an unknown model", async () => {
    const { POST } = await import("@/app/api/chat/route")

    const response = await POST(
      chatRequest({ content: "Hello", model: "not/a-model" })
    )

    expect(response.status).toBe(400)
  })
})
