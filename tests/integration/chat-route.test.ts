import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { agentSystemPrompt } from "@/lib/agent"

const hasDb = Boolean(process.env.DATABASE_URL)

// The prompt of the platform: the identity of the agent and the component
// library.
const SYSTEM_PROMPT = agentSystemPrompt()

const USER = "user-a"
const OTHER_USER = "user-b"

// The session of the caller: the route reads it to scope the conversations.
const session = vi.hoisted(() => ({
  userId: "user-a" as string | null,
  role: "EMPLOYEE" as string | null,
}))

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () =>
        session.userId
          ? {
              user: { id: session.userId, role: session.role },
              session: { id: "session-a" },
            }
          : null,
    },
  },
}))

function chatRequest(body: unknown) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

type FetchMock = ReturnType<
  typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>
>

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

function mockNimStream(parts: string[]) {
  const body = parts
    .map(
      (part) =>
        `data: ${JSON.stringify({
          model: "nvidia/nemotron-3.5-bolt-e4b",
          choices: [{ delta: { content: part } }],
        })}\n\n`
    )
    .concat("data: [DONE]\n\n")
    .join("")
  const fetchMock = vi.fn<
    (url: string, init: RequestInit) => Promise<Response>
  >(
    async () =>
      new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
  )
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

type ChatStreamEvent =
  | { type: "delta"; text: string }
  | { type: "reset" }
  | {
      type: "done"
      payload: { conversationId: string; reply: string }
    }
  | { type: "error"; message: string }

async function readChatStream(response: Response) {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const events: ChatStreamEvent[] = []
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
        events.push(JSON.parse(line) as ChatStreamEvent)
      }
      newline = buffer.indexOf("\n")
    }
  }
  return events
}

function sentMessages(fetchMock: FetchMock, call = 0) {
  const request = fetchMock.mock.calls[call]
  return JSON.parse(request[1].body as string) as {
    model: string
    messages: { role: string; content: string }[]
  }
}

// The web search and the model answer travel on the same fetch: the mock
// answers Tavily and NVIDIA NIM apart.
function mockWebSearch(results: unknown[], content = "Bonjour") {
  const fetchMock = vi.fn<
    (url: string, init: RequestInit) => Promise<Response>
  >(async (url) => {
    if (url.includes("tavily")) {
      return new Response(JSON.stringify({ results }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    }
    return new Response(
      JSON.stringify({
        model: "nvidia/nemotron-3.5-bolt-e4b",
        choices: [{ message: { content } }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )
  })
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

function nimMessages(fetchMock: FetchMock) {
  const request = fetchMock.mock.calls.find(([url]) =>
    String(url).includes("chat/completions")
  )
  return JSON.parse(request![1].body as string) as {
    model: string
    messages: { role: string; content: string }[]
  }
}

describe.skipIf(!hasDb)("chat api", () => {
  // The conversations belong to a user: the rows exist so the foreign key
  // holds.
  beforeEach(async () => {
    const { prisma } = await import("@/lib/prisma")
    for (const id of [USER, OTHER_USER]) {
      await prisma.user.upsert({
        where: { email: `${id}@example.com` },
        create: { id, email: `${id}@example.com`, name: id },
        update: {},
      })
    }
  })

  afterEach(async () => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    session.userId = USER
    session.role = "EMPLOYEE"
    const { prisma } = await import("@/lib/prisma")
    await prisma.user.deleteMany({
      where: {
        email: { in: [`${USER}@example.com`, `${OTHER_USER}@example.com`] },
      },
    })
  })

  it("persists the question and the answer", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const response = await POST(
      chatRequest({ conversationId: crypto.randomUUID(), content: "Hello" })
    )
    expect(response.status).toBe(200)

    const payload = (await response.json()) as {
      conversationId: string
      messageId: string
      userMessageId: string
      reply: string
    }
    expect(payload.reply).toBe("Bonjour")

    const conversation = await prisma.conversation.findUnique({
      where: { id: payload.conversationId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    })
    expect(conversation?.userId).toBe(USER)
    expect(
      conversation?.messages.map((message) => [message.role, message.content])
    ).toEqual([
      ["USER", "Hello"],
      ["ASSISTANT", "Bonjour"],
    ])

    await prisma.conversation.delete({ where: { id: payload.conversationId } })
  })

  it("streams the answer and persists it", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimStream(["Bon", "jour"])

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const response = await POST(
      chatRequest({ conversationId, content: "Hello", stream: true })
    )
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toContain(
      "application/x-ndjson"
    )

    const events = await readChatStream(response)
    const deltas = events
      .filter((event) => event.type === "delta")
      .map((event) => event.text)
    expect(deltas).toEqual(["Bon", "jour"])

    const done = events.find((event) => event.type === "done")
    expect(done?.type === "done" ? done.payload.reply : null).toBe("Bonjour")

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    })
    expect(
      conversation?.messages.map((message) => [message.role, message.content])
    ).toEqual([
      ["USER", "Hello"],
      ["ASSISTANT", "Bonjour"],
    ])

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("keeps the conversation history for the next question", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockNimReply("Again")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const first = (await (
      await POST(chatRequest({ conversationId, content: "Hello" }))
    ).json()) as { conversationId: string }
    await POST(
      chatRequest({
        conversationId: first.conversationId,
        content: "Again",
      })
    )

    expect(sentMessages(fetchMock, 1).messages).toEqual([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: "Hello" },
      { role: "assistant", content: "Again" },
      { role: "user", content: "Again" },
    ])

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("uses the model requested by the client", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const response = await POST(
      chatRequest({
        conversationId,
        content: "Hello",
        model: "nvidia/nemotron-3.5-lightning-30b-a3b",
      })
    )
    expect(response.status).toBe(200)
    expect(sentMessages(fetchMock).model).toBe(
      "nvidia/nemotron-3.5-lightning-30b-a3b"
    )

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("rejects an unknown model", async () => {
    const { POST } = await import("@/app/api/chat/route")

    const response = await POST(
      chatRequest({ content: "Hello", model: "not/a-model" })
    )

    expect(response.status).toBe(400)
  })

  it("gives the sources of the web to the model when the user asks for it", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    vi.stubEnv("TAVILY_API_KEY", "tvly-test-key")
    const fetchMock = mockWebSearch([
      {
        title: "Yuta Corporation",
        url: "https://yuta-corp-mg.vercel.app",
        content: "Build what matters",
      },
    ])

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const response = await POST(
      chatRequest({
        conversationId,
        content: "What is Yuta Corporation?",
        search: true,
      })
    )
    expect(response.status).toBe(200)

    const system = nimMessages(fetchMock).messages[0]
    expect(system.content.startsWith(SYSTEM_PROMPT)).toBe(true)
    expect(system.content).toContain("https://yuta-corp-mg.vercel.app")
    expect(system.content).toContain("Build what matters")

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("answers without the sources when the web search fails", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    vi.stubEnv("TAVILY_API_KEY", "tvly-test-key")
    const fetchMock = vi.fn<
      (url: string, init: RequestInit) => Promise<Response>
    >(async (url) => {
      if (url.includes("tavily")) {
        return new Response("nope", { status: 500 })
      }
      return new Response(
        JSON.stringify({
          model: "nvidia/nemotron-3.5-bolt-e4b",
          choices: [{ message: { content: "Bonjour" } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    })
    vi.stubGlobal("fetch", fetchMock)

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const response = await POST(
      chatRequest({
        conversationId,
        content: "What is Yuta Corporation?",
        search: true,
      })
    )
    expect(response.status).toBe(200)

    // The prompt of the model stays the one of the platform: no source, no
    // trace of the failed search.
    const system = nimMessages(fetchMock).messages[0]
    expect(system.content).toBe(SYSTEM_PROMPT)

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("does not search the web unless the user asks for it", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const response = await POST(
      chatRequest({ conversationId, content: "What is Yuta Corporation?" })
    )
    expect(response.status).toBe(200)

    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).includes("tavily"))
    ).toHaveLength(0)

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("rejects an empty message", async () => {
    const { POST } = await import("@/app/api/chat/route")

    const response = await POST(chatRequest({ content: "   " }))

    expect(response.status).toBe(400)
  })

  it("refuses a request without a session", async () => {
    session.userId = null
    const { POST } = await import("@/app/api/chat/route")

    const response = await POST(chatRequest({ content: "Hello" }))

    expect(response.status).toBe(401)
  })

  it("refuses a member who waits for an administrator", async () => {
    session.role = "PENDING"
    const { POST } = await import("@/app/api/chat/route")

    const response = await POST(chatRequest({ content: "Hello" }))

    expect(response.status).toBe(403)
  })

  it("refuses a conversation owned by another user", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    await POST(chatRequest({ conversationId, content: "Hello" }))

    session.userId = OTHER_USER
    const response = await POST(
      chatRequest({ conversationId, content: "Again" })
    )

    expect(response.status).toBe(404)

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { messages: true },
    })
    expect(conversation?.messages).toHaveLength(2)

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("regenerates an answer without repeating the question", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockNimReply("Again")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const first = (await (
      await POST(chatRequest({ conversationId, content: "Hello" }))
    ).json()) as { messageId: string }

    const response = await POST(
      chatRequest({
        conversationId,
        action: "regenerate",
        targetMessageId: first.messageId,
      })
    )
    expect(response.status).toBe(200)

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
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

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("drops the edited question and everything after it", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const first = (await (
      await POST(chatRequest({ conversationId, content: "Hello" }))
    ).json()) as { userMessageId: string }
    await POST(chatRequest({ conversationId, content: "Again" }))

    const response = await POST(
      chatRequest({
        conversationId,
        action: "replace",
        targetMessageId: first.userMessageId,
        content: "Hello again",
      })
    )
    expect(response.status).toBe(200)

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    })
    expect(
      conversation?.messages.map((message) => [message.role, message.content])
    ).toEqual([
      ["USER", "Hello again"],
      ["ASSISTANT", "Bonjour"],
    ])
    expect(sentMessages(fetchMock, 2).messages).toEqual([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: "Hello again" },
    ])

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("appends the question when the previous attempt was never stored", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const response = await POST(
      chatRequest({
        conversationId,
        action: "replace",
        targetMessageId: crypto.randomUUID(),
        content: "Hello",
      })
    )
    expect(response.status).toBe(200)

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    })
    expect(
      conversation?.messages.map((message) => [message.role, message.content])
    ).toEqual([
      ["USER", "Hello"],
      ["ASSISTANT", "Bonjour"],
    ])

    await prisma.conversation.delete({ where: { id: conversationId } })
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
    const response = await POST(
      chatRequest({ conversationId: crypto.randomUUID(), content: "Hello" })
    )

    expect(response.status).toBe(502)
    expect(await prisma.conversation.count()).toBe(before)
  })

  it("lists the conversations of the user only", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { GET, POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    await POST(chatRequest({ conversationId, content: "Hello" }))
    session.userId = OTHER_USER
    await POST(chatRequest({ conversationId: crypto.randomUUID() }))
    session.userId = USER

    const response = await GET(new Request("http://localhost/api/chat"))
    const payload = (await response.json()) as {
      conversations: { id: string; title: string }[]
    }

    expect(payload.conversations.map((c) => c.id)).toContain(conversationId)
    expect(payload.conversations.map((c) => c.id)).not.toContain(
      (
        await prisma.conversation.findFirst({
          where: { userId: OTHER_USER },
          select: { id: true },
        })
      )?.id
    )

    await prisma.conversation.deleteMany({
      where: { userId: { in: [USER, OTHER_USER] } },
    })
  })

  it("updates the title, the pin and the archive flags", async () => {
    const { PATCH } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    await prisma.conversation.create({
      data: { id: conversationId, userId: USER, title: "First" },
    })

    const response = await PATCH(
      new Request("http://localhost/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: conversationId,
          title: "Renamed",
          pinned: true,
          archived: true,
        }),
      })
    )
    expect(response.status).toBe(200)

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    })
    expect(conversation).toMatchObject({
      title: "Renamed",
      pinned: true,
      archived: true,
    })

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("shares a conversation with a link and gives access to the holder", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { GET, PATCH, POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    await POST(chatRequest({ conversationId, content: "Hello" }))

    const patch = await PATCH(
      new Request("http://localhost/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: conversationId, share: true }),
      })
    )
    const { shareToken } = (await patch.json()) as { shareToken: string }
    expect(shareToken).not.toBe("")

    session.userId = OTHER_USER
    const shared = await GET(
      new Request(`http://localhost/api/chat?share=${shareToken}`, {
        headers: { "X-Chat-Share": shareToken },
      })
    )
    const payload = (await shared.json()) as {
      conversations: {
        id: string
        messages: unknown[]
        shareToken: string | null
      }[]
      opened: string | null
    }
    expect(payload.conversations.map((c) => c.id)).toEqual([conversationId])
    expect(payload.conversations[0].messages).toHaveLength(2)
    // The token stays with the owner: the holder of the link cannot pass it
    // on.
    expect(payload.conversations[0].shareToken).toBeNull()
    expect(payload.opened).toBe(conversationId)

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("stops a shared link when the owner revokes the share", async () => {
    const { GET, PATCH } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    await prisma.conversation.create({
      data: {
        id: conversationId,
        userId: USER,
        title: "First",
        shareToken: "share-token",
      },
    })

    const revoke = await PATCH(
      new Request("http://localhost/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: conversationId, share: false }),
      })
    )
    expect(revoke.status).toBe(200)

    session.userId = OTHER_USER
    const shared = await GET(
      new Request("http://localhost/api/chat?share=share-token", {
        headers: { "X-Chat-Share": "share-token" },
      })
    )
    const payload = (await shared.json()) as {
      conversations: unknown[]
      opened: string | null
    }
    expect(payload.conversations).toEqual([])
    expect(payload.opened).toBeNull()

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("refuses to rewrite the history of a shared conversation", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockNimReply("Bonjour")

    const { POST } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    const first = (await (
      await POST(chatRequest({ conversationId, content: "Hello" }))
    ).json()) as { userMessageId: string }

    session.userId = OTHER_USER
    const replace = await POST(
      chatRequest({
        conversationId,
        action: "replace",
        targetMessageId: first.userMessageId,
        content: "Hijacked",
      })
    )
    const regenerate = await POST(
      chatRequest({
        conversationId,
        action: "regenerate",
        targetMessageId: first.userMessageId,
      })
    )

    expect(replace.status).toBe(404)
    expect(regenerate.status).toBe(404)

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { messages: true },
    })
    expect(conversation?.messages).toHaveLength(2)

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("refuses to rename or delete a shared conversation to the link holder", async () => {
    const { DELETE, PATCH } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    await prisma.conversation.create({
      data: {
        id: conversationId,
        userId: USER,
        title: "First",
        shareToken: "share-token",
      },
    })

    session.userId = OTHER_USER
    const patch = await PATCH(
      new Request("http://localhost/api/chat", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-Chat-Share": "share-token",
        },
        body: JSON.stringify({ id: conversationId, title: "Hijacked" }),
      })
    )
    const del = await DELETE(
      new Request(`http://localhost/api/chat?id=${conversationId}`, {
        method: "DELETE",
        headers: { "X-Chat-Share": "share-token" },
      })
    )

    expect(patch.status).toBe(404)
    expect(del.status).toBe(404)
    expect(
      await prisma.conversation.findUnique({ where: { id: conversationId } })
    ).toMatchObject({ title: "First" })

    await prisma.conversation.delete({ where: { id: conversationId } })
  })

  it("deletes a conversation of the user", async () => {
    const { DELETE } = await import("@/app/api/chat/route")
    const { prisma } = await import("@/lib/prisma")

    const conversationId = crypto.randomUUID()
    await prisma.conversation.create({
      data: { id: conversationId, userId: USER, title: "First" },
    })

    const response = await DELETE(
      new Request(`http://localhost/api/chat?id=${conversationId}`, {
        method: "DELETE",
      })
    )
    expect(response.status).toBe(200)
    expect(
      await prisma.conversation.findUnique({ where: { id: conversationId } })
    ).toBeNull()
  })
})
