import { beforeEach, describe, expect, it, vi } from "vitest"

const { chatCompletion, chatCompletionStream, executeAction } = vi.hoisted(
  () => ({
    chatCompletion: vi.fn(),
    chatCompletionStream: vi.fn(),
    executeAction: vi.fn(),
  })
)

vi.mock("@/lib/nim", () => ({ chatCompletion, chatCompletionStream }))
vi.mock("@/lib/executor", () => ({ executeAction }))

import { runAgent, type AgentStreamEvent } from "@/lib/agent"

const input = {
  model: { id: "nvidia/nemotron-3-nano-30b-a3b", maxTokens: 256 },
  question: "What did Claire write?",
  messages: [{ role: "user" as const, content: "What did Claire write?" }],
  userId: "user-1",
  conversationId: "conversation-1",
  connectors: ["gmail" as const],
}

// A round of the model: the text it writes and the calls it asks for.
type Round = {
  content: string
  toolCalls?: { id: string; name: string; arguments: string }[]
}

function rounds(...list: Round[]) {
  let index = 0
  chatCompletionStream.mockImplementation(
    async (_request: unknown, onDelta: (text: string) => void) => {
      const round = list[index++]
      onDelta(round.content)
      return {
        content: round.content,
        reasoning: null,
        model: "nvidia/nemotron-3-nano-30b-a3b",
        toolCalls: round.toolCalls ?? [],
      }
    }
  )
}

describe("runAgent", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv("JEV_BASE_URL", "")
    vi.stubEnv("JEV_API_KEY", "")
    executeAction.mockResolvedValue({
      status: "executed",
      output: { messages: [] },
      risk: "read",
      suspect: false,
    })
  })

  it("takes back the text of a round that ended on a tool call", async () => {
    rounds(
      {
        content: "Let me look.",
        toolCalls: [
          { id: "call-1", name: "gmail_search_emails", arguments: "{}" },
        ],
      },
      { content: "Claire wrote about the launch." }
    )

    const events: AgentStreamEvent[] = []
    const result = await runAgent({
      ...input,
      onEvent: (event) => events.push(event),
    })

    // The reset comes after the tool ran and before the answer streams.
    expect(events).toEqual([
      { type: "delta", text: "Let me look." },
      { type: "reset" },
      { type: "delta", text: "Claire wrote about the launch." },
    ])
    expect(result.content).toBe("Claire wrote about the launch.")
    expect(result.steps).toEqual([
      expect.objectContaining({
        action: "gmail_search_emails",
        status: "done",
      }),
    ])
  })

  it("keeps the text of the round that waits for a confirmation", async () => {
    rounds({
      content: "Here is what I am about to do.",
      toolCalls: [
        {
          id: "call-1",
          name: "gmail_send_email",
          arguments: JSON.stringify({
            to: ["claire@example.com"],
            subject: "Hello",
            body: "Hi",
          }),
        },
      ],
    })
    executeAction.mockResolvedValue({
      status: "pending",
      summary: {
        kind: "send_email",
        to: ["claire@example.com"],
        subject: "Hello",
        body: "Hi",
      },
      input: {
        to: ["claire@example.com"],
        subject: "Hello",
        body: "Hi",
      },
      risk: "write_sensitive",
    })

    const events: AgentStreamEvent[] = []
    const result = await runAgent({
      ...input,
      onEvent: (event) => events.push(event),
    })

    // The answer waits for the user: it is not taken back.
    expect(events).toEqual([
      { type: "delta", text: "Here is what I am about to do." },
    ])
    expect(result.pending?.tool).toBe("gmail_send_email")
  })
})
