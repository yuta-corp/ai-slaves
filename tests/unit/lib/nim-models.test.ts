import { describe, expect, it } from "vitest"

import {
  availableNimModels,
  DEFAULT_NIM_MODEL_ID,
  findNimModel,
  NIM_MODELS,
} from "@/lib/nim-models"

describe("nim models", () => {
  it("keeps only the curated models the catalogue still lists", () => {
    const available = availableNimModels([
      "poolside/laguna-xs-2.1",
      "meta/llama-3.3-70b-instruct",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
    ])

    expect(available.map((model) => model.id)).toEqual([
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "poolside/laguna-xs-2.1",
    ])
  })

  it("offers a default that resolves to a curated model", () => {
    expect(NIM_MODELS.length).toBeGreaterThan(0)
    expect(findNimModel(DEFAULT_NIM_MODEL_ID)?.id).toBe(DEFAULT_NIM_MODEL_ID)
  })
})
