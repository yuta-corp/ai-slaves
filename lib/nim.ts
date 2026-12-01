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
  model: string
}

const DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"

function getApiKey() {
  const apiKey = process.env.NVIDIA_API_KEY
  if (!apiKey) {
    throw new Error("NVIDIA_API_KEY is not set")
  }
  return apiKey
}

function getBaseUrl() {
  const baseUrl = process.env.NVIDIA_API_BASE_URL ?? DEFAULT_BASE_URL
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
      ...(request.temperature !== undefined
        ? { temperature: request.temperature }
        : {}),
      ...(request.maxTokens !== undefined
        ? { max_tokens: request.maxTokens }
        : {}),
    }),
  })

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500)
    throw new Error(`NVIDIA NIM request failed (${response.status}): ${detail}`)
  }

  const payload = (await response.json()) as {
    model?: string
    choices?: { message?: { content?: string } }[]
  }
  const content = payload.choices?.[0]?.message?.content
  if (!content) {
    throw new Error("NVIDIA NIM response contained no message content")
  }

  return { content, model: payload.model ?? request.model }
}
