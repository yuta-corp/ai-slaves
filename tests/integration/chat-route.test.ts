import { afterEach, describe, expect, it, vi } from "vitest"

const hasDb = Boolean(process.env.DATABASE_URL)

const SYSTEM_PROMPT =
  "You are the assistant of AI Slaves, Utah Corporation's internal AI platform. Answer clearly and concisely."

function chatRequest(body: unknown) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

function mockNimReply(content: string, reasoning: string | null = null) {
  const fetchMock = vi.fn<
    (url: string, init: RequestInit) => Promise<Response>
  >(
    async () =>
      new Response(
        JSON.stringify({
          model: "nvidia/nemotron-3.5-bolt-e4b",
          choices: [{ message: { content, reasoning_content: reasoning } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
  )
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

function sentMessages(fetchMock: ReturnType<typeof mockNimReply>, call = 0) {
  const request = fetchMock.mock.calls[call]
  return JSON.parse(request[1].body as string) as {
    model: string
    messages: { role: string; content: string }[]
  }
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
      token: string
      messageId: string
      reply: string
    }
    expect(payload.reply).toBe("Bonjour")
    expect(payload.token).not.toBe("")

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
    ).json()) as { conversationId: string; token: string }
    await POST(
      chatRequest({
        conversationId: first.conversationId,
        token: first.token,
        content: "Again",
      })
    )

    const body = sentMessages(fetchMock, 1)
    expect(body.messages).toEqual([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Again" },
      { role: "user", content: "Again" },
    ])

    await prisma.conversation.delete({ where: { id: first.conversationId } })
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
    expect(sentMessages(fetchMock).model).toBe(
      "nvidia/nemotron-3.5-lightning-30b-a3b"
    )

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

  it("rejects an empty message", async () => {
    const { POST } = await import("@/app/api/chat/route")

    const response = await POST(chatRequest({ content: "   " }))

    expect(response.status).toBe(400)
  })

  it("refuses a conversation without its token", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const first = (await (
      await POST(chatRequest({ content: "Hello" }))
    ).json()) as { conversationId: string }

    const response = await POST(
      chatRequest({
        conversationId: first.conversationId,
        token: "not-the-token",
        content: "Again",
      })
    )

    expect(response.status).toBe(404)

    const conversation = await prisma.conversation.findUnique({
      where: { id: first.conversationId },
      include: { messages: true },
    })
    expect(conversation?.messages).toHaveLength(2)

    await prisma.conversation.delete({ where: { id: first.conversationId } })
  })

  it("regenerates an answer without repeating the question", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockNimReply("Again")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const first = (await (
      await POST(chatRequest({ content: "Hello" }))
    ).json()) as { conversationId: string; token: string; messageId: string }

    const response = await POST(
      chatRequest({
        conversationId: first.conversationId,
        token: first.token,
        action: "regenerate",
        targetMessageId: first.messageId,
      })
    )
    expect(response.status).toBe(200)

    const conversation = await prisma.conversation.findUnique({
      where: { id: first.conversationId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    })
    expect(
      conversation?.messages.map((message) => [message.role, message.content])
    ).toEqual([
      ["USER", "Hello"],
      ["ASSISTANT", "Again"],
    ])
    expect(sentMessages(fetchMock, 1).messages).toEqual([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: "Hello" },
    ])

    await prisma.conversation.delete({ where: { id: first.conversationId } })
  })

  it("stores the message id chosen by the client", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const userMessageId = crypto.randomUUID()
    const response = await POST(
      chatRequest({ content: "Hello", userMessageId })
    )
    expect(response.status).toBe(200)

    const payload = (await response.json()) as { conversationId: string }
    const conversation = await prisma.conversation.findUnique({
      where: { id: payload.conversationId },
      include: { messages: true },
    })
    expect(conversation?.messages[0].id).toBe(userMessageId)

    await prisma.conversation.delete({ where: { id: payload.conversationId } })
  })

  it("replaces a message and everything after it", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Answer")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const firstId = crypto.randomUUID()
    const first = (await (
      await POST(chatRequest({ content: "Hello", userMessageId: firstId }))
    ).json()) as { conversationId: string; token: string }
    await POST(
      chatRequest({
        conversationId: first.conversationId,
        token: first.token,
        content: "Second",
        userMessageId: crypto.randomUUID(),
      })
    )

    const response = await POST(
      chatRequest({
        conversationId: first.conversationId,
        token: first.token,
        action: "replace",
        targetMessageId: firstId,
        content: "Edited",
        userMessageId: crypto.randomUUID(),
      })
    )
    expect(response.status).toBe(200)

    const conversation = await prisma.conversation.findUnique({
      where: { id: first.conversationId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    })
    expect(
      conversation?.messages.map((message) => [message.role, message.content])
    ).toEqual([
      ["USER", "Edited"],
      ["ASSISTANT", "Answer"],
    ])

    await prisma.conversation.delete({ where: { id: first.conversationId } })
  })

  it("keeps nothing when the model call fails", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = vi.fn<
      (url: string, init: RequestInit) => Promise<Response>
    >(
      async () =>
        new Response("boom", {
          status: 500,
        })
    )
    vi.stubGlobal("fetch", fetchMock)

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const before = await prisma.conversation.count()
    const response = await POST(chatRequest({ content: "Hello" }))

    expect(response.status).toBe(502)
    expect(await prisma.conversation.count()).toBe(before)
  })
})
