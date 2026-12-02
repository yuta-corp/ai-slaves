import { describe, expect, it } from "vitest"

import { chatCompletion } from "@/lib/nim"

const hasApiKey = Boolean(process.env.NVIDIA_NIM_API_KEY)

describe.skipIf(!hasApiKey)("NVIDIA NIM", () => {
  it("returns a completion", async () => {
    const result = await chatCompletion({
      model: "nvidia/nemotron-3.5-bolt-e4b",
      messages: [
        { role: "user", content: "Reply with the single word: ready" },
      ],
      maxTokens: 16,
    })

    expect(result.content.length).toBeGreaterThan(0)
  }, 60_000)
})
