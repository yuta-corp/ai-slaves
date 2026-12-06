import OpenAI from "openai"
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions"

// NVIDIA NIM is the only provider: the OpenAI client talks to its
// OpenAI-compatible endpoint.
const DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"

export type NimRole = "system" | "user" | "assistant" | "tool"

export type NimToolCall = {
  id: string
  name: string
  arguments: string
}

export type NimTool = {
  type: "function"
  function: {
    name: string
    description?: string
    parameters: Record<string, unknown>
  }
}

export type NimMessage =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | {
      role: "assistant"
      content: string | null
      tool_calls?: {
        id: string
        type: "function"
        function: { name: string; arguments: string }
      }[]
    }
  | { role: "tool"; content: string; tool_call_id: string }

export type NimChatRequest = {
  model: string
  messages: NimMessage[]
  temperature?: number
  maxTokens?: number
  /** The functions the model can call. */
  tools?: NimTool[]
  toolChoice?: "auto" | "none"
}

export type NimChatResult = {
  content: string
  reasoning: string | null
  model: string
  /** The calls the model asks for, empty when it answers directly. */
  toolCalls: NimToolCall[]
}

function client() {
  const apiKey = process.env.NVIDIA_NIM_API_KEY
  if (!apiKey) {
    throw new Error("NVIDIA_NIM_API_KEY is not set")
  }
  return new OpenAI({
    apiKey,
    baseURL: (process.env.NVIDIA_NIM_BASE_URL || DEFAULT_BASE_URL).replace(
      /\/+$/,
      ""
    ),
  })
}

export async function chatCompletion(
  request: NimChatRequest
): Promise<NimChatResult> {
  let completion
  try {
    completion = await client().chat.completions.create({
      model: request.model,
      messages: request.messages as ChatCompletionMessageParam[],
      ...(request.temperature === undefined
        ? {}
        : { temperature: request.temperature }),
      ...(request.maxTokens === undefined
        ? {}
        : { max_tokens: request.maxTokens }),
      ...(request.tools
        ? { tools: request.tools as unknown as ChatCompletionTool[] }
        : {}),
      ...(request.toolChoice ? { tool_choice: request.toolChoice } : {}),
    })
  } catch (error) {
    // The upstream detail can carry account information: it stays in the
    // message of the error, the server logs it and never the browser.
    const failure = error as {
      status?: number
      message?: string
      error?: unknown
    }
    const body = failure.error
    const message = failure.message ?? String(error)
    // The SDK prefixes the message with the status: the detail alone is
    // enough.
    const detail =
      typeof body === "string"
        ? body
        : ((body as { message?: string } | undefined)?.message ??
          message.replace(/^\d{3}\s+/, ""))
    throw new Error(
      `NVIDIA NIM request failed (${failure.status ?? "unknown"}): ${detail.slice(0, 500)}`
    )
  }

  const message = completion.choices[0]?.message
  const content = message?.content ?? ""
  // NVIDIA NIM only answers with the function calls: the custom calls of the
  // SDK are not part of the protocol we use.
  const rawCalls = (message?.tool_calls ?? []) as {
    id: string
    function: { name: string; arguments: string }
  }[]
  const toolCalls = rawCalls.map((call) => ({
    id: call.id,
    name: call.function.name,
    arguments: call.function.arguments,
  }))

  if (!content && toolCalls.length === 0) {
    const reasoning = (
      message as { reasoning_content?: string | null } | undefined
    )?.reasoning_content
    throw new Error(
      reasoning
        ? "NVIDIA NIM model returned reasoning only, no answer (raise maxTokens or use a non-reasoning model)"
        : "NVIDIA NIM response contained no message content"
    )
  }

  return {
    content,
    reasoning:
      (message as { reasoning_content?: string | null } | undefined)
        ?.reasoning_content ?? null,
    model: completion.model ?? request.model,
    toolCalls,
  }
}
