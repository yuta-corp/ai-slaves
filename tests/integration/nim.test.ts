import { describe, expect, it } from "vitest"

const hasApiKey = Boolean(process.env.NVIDIA_API_KEY)

describe.skipIf(!hasApiKey)("NVIDIA NIM", () => {
  it("returns a completion", async () => {
    const { chatCompletion } = await import("@/lib/nim")

    const result = await chatCompletion({
      model: "nvidia/nemotron-3-nano-30b-a3b",
      messages: [
        { role: "user", content: "Reply with the single word: ready" },
      ],
      maxTokens: 16,
    })

    expect(result.content.length).toBeGreaterThan(0)
  }, 60_000)
})
