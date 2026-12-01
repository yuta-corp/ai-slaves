export type NimModel = {
  id: string
  label: string
  description: string
  reasoning: boolean
  maxTokens: number
}

// Chat models verified against the NVIDIA NIM catalogue for this account.
// The build.nvidia.com catalog lists them as `nvidia/<publisher>/<model>`; the
// API expects `<publisher>/<model>`.
export const NIM_MODELS: NimModel[] = [
  {
    id: "nvidia/nemotron-3.5-bolt-e4b",
    label: "Nemotron 3.5 Bolt",
    description: "Fastest, direct answers",
    reasoning: false,
    maxTokens: 1024,
  },
  {
    id: "minimaxai/minimax-m3.1-flash",
    label: "MiniMax M3.1 Flash",
    description: "Reasoning, fast",
    reasoning: true,
    maxTokens: 4096,
  },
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
    id: "mistralai/mistral-large-4-1t-a52b",
    label: "Mistral Large 4",
    description: "Reasoning, general purpose",
    reasoning: true,
    maxTokens: 4096,
  },
  {
    id: "moonshotai/kimi-k3.1-pro",
    label: "Kimi K3.1 Pro",
    description: "Reasoning, long horizon tasks",
    reasoning: true,
    maxTokens: 4096,
  },
  {
    id: "stepfun-ai/step-5-preview",
    label: "Step 5 Preview",
    description: "Reasoning, preview model",
    reasoning: true,
    maxTokens: 4096,
  },
  {
    id: "poolside/laguna-xs-2.1",
    label: "Laguna XS 2.1",
    description: "Code specialist",
    reasoning: false,
    maxTokens: 1024,
  },
]

// Not offered in the picker: google/google-paligemma (404 on chat completions),
// z-ai/glm-5.3-flash (times out), and the safety guard / content safety models
// (classifiers, not conversational models).
export const DEFAULT_NIM_MODEL_ID = NIM_MODELS[0].id

export function findNimModel(id: string | undefined | null) {
  return NIM_MODELS.find((model) => model.id === id)
}
