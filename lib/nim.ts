export type NimRole = "system" | "user" | "assistant"

export type NimMessage = {
  role: NimRole
  content: string
}

export type NimChatRequest = {
  model: string
  messages: NimMessage[]
  temperature?: number
  maxTokens?: number
}

export type NimChatResult = {
  content: string
  reasoning: string | null
  model: string
}

const DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"

function getApiKey() {
  const apiKey = process.env.NVIDIA_NIM_API_KEY
  if (!apiKey) {
    throw new Error("NVIDIA_NIM_API_KEY is not set")
  }
  return apiKey
}

function getBaseUrl() {
  const baseUrl = process.env.NVIDIA_NIM_BASE_URL || DEFAULT_BASE_URL
  return baseUrl.replace(/\/+$/, "")
}

export async function chatCompletion(
  request: NimChatRequest
): Promise<NimChatResult> {
  const apiKey = getApiKey()

  const response = await fetch(`${getBaseUrl()}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: request.model,
      messages: request.messages,
      temperature: request.temperature,
      max_tokens: request.maxTokens,
    }),
  })

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500)
    throw new Error(`NVIDIA NIM request failed (${response.status}): ${detail}`)
  }

  const payload = (await response.json()) as {
    model?: string
    choices?: {
      message?: { content?: string | null; reasoning_content?: string | null }
    }[]
  }
  const message = payload.choices?.[0]?.message
  const content = message?.content
  if (!content) {
    throw new Error(
      message?.reasoning_content
        ? "NVIDIA NIM model returned reasoning only, no answer (raise maxTokens or use a non-reasoning model)"
        : "NVIDIA NIM response contained no message content"
    )
  }

  return {
    content,
    reasoning: message?.reasoning_content ?? null,
    model: payload.model ?? request.model,
  }
}
