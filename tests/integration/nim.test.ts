import { describe, expect, it } from "vitest"

import { chatCompletion } from "@/lib/nim"
import { NIM_MODELS } from "@/lib/nim-models"

const hasApiKey = Boolean(process.env.NVIDIA_NIM_API_KEY)
// A non-reasoning model: a reasoning one can spend the whole token budget on
// the reasoning and answer with nothing.
const model = NIM_MODELS.find((m) => !m.reasoning) ?? NIM_MODELS[0]

describe.skipIf(!hasApiKey)("NVIDIA NIM", () => {
  it("returns a completion", async () => {
    const result = await chatCompletion({
      model: model.id,
      messages: [
        { role: "user", content: "Reply with the single word: ready" },
      ],
      maxTokens: 64,
    })

    expect(result.content.length).toBeGreaterThan(0)
  }, 120_000)
})
