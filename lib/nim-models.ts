export type NimModel = {
  id: string
  label: string
  description: string
  reasoning: boolean
  maxTokens: number
}

// Chat models that answer on this account. The build.nvidia.com catalogue
// lists them as `nvidia/<publisher>/<model>`; the API expects
// `<publisher>/<model>`. Retired, timed-out, embedding and classifier models
// are left out. The browser narrows this list to what the provider still
// publishes once per session.
export const NIM_MODELS: NimModel[] = [
  {
    id: "nvidia/nemotron-3.5-lightning-30b-a3b",
    label: "Nemotron 3.5 Lightning",
    description: "Reasoning, higher quality",
    reasoning: true,
    maxTokens: 4096,
  },
  {
    id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning",
    label: "Nemotron 3 Nano Omni",
    description: "Reasoning, multimodal",
    reasoning: true,
    maxTokens: 4096,
  },
  {
    id: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    label: "Nemotron 3.5 Super VL",
    description: "Reasoning, vision-language",
    reasoning: true,
    maxTokens: 4096,
  },
  {
    id: "thinkingmachines/inkling-2-mini",
    label: "Inkling 2 Mini",
    description: "Reasoning, lightweight",
    reasoning: true,
    maxTokens: 4096,
  },
  {
    id: "poolside/laguna-xs-2.1",
    label: "Laguna XS 2.1",
    description: "Code specialist",
    reasoning: false,
    maxTokens: 4096,
  },
]

export const DEFAULT_NIM_MODEL_ID = NIM_MODELS[0].id

export function findNimModel(id: string | undefined | null) {
  return NIM_MODELS.find((model) => model.id === id)
}

// The catalogue endpoint can lag behind the chat endpoint or list models that
// are not conversational: keep only the curated entries it still reports.
export function availableNimModels(ids: readonly string[]) {
  const available = new Set(ids)
  return NIM_MODELS.filter((model) => available.has(model.id))
}
