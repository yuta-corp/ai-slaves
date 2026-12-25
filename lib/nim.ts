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
  /** The client went away: the request stops and the tokens are not paid. */
  signal?: AbortSignal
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
    // The SDK default is ten minutes: a stuck model would hang the chat route
    // until the platform kills it.
    timeout: 60_000,
    maxRetries: 1,
  })
}

function requestBody(request: NimChatRequest) {
  return {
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
  }
}

function requestOptions(request: NimChatRequest) {
  return request.signal ? { signal: request.signal } : undefined
}

// The upstream detail can carry account information: it stays in the message
// of the error, the server logs it and never the browser.
function fail(error: unknown): never {
  const failure = error as {
    status?: number
    message?: string
    error?: unknown
  }
  const body = failure.error
  const message = failure.message ?? String(error)
  // The SDK prefixes the message with the status: the detail alone is enough.
  const detail =
    typeof body === "string"
      ? body
      : ((body as { message?: string } | undefined)?.message ??
        message.replace(/^\d{3}\s+/, ""))
  throw new Error(
    `NVIDIA NIM request failed (${failure.status ?? "unknown"}): ${detail.slice(0, 500)}`
  )
}

function readCalls(
  raw: { id: string; function: { name: string; arguments: string } }[]
): NimToolCall[] {
  return raw.map((call) => ({
    id: call.id,
    name: call.function.name,
    arguments: call.function.arguments,
  }))
}

function emptyAnswer(reasoning: string | null): never {
  throw new Error(
    reasoning
      ? "NVIDIA NIM model returned reasoning only, no answer (raise maxTokens or use a non-reasoning model)"
      : "NVIDIA NIM response contained no message content"
  )
}

// A model can stay listed in the catalogue after it stops answering: a tiny
// completion tells whether it is usable before the picker offers it.
export async function probeNimModel(model: string): Promise<boolean> {
  try {
    await client().chat.completions.create(
      {
        model,
        messages: [{ role: "user", content: "ping" }],
        max_tokens: 1,
      },
      { timeout: 20_000, maxRetries: 0 }
    )
    return true
  } catch {
    return false
  }
}

export async function listNimModels(): Promise<string[]> {
  try {
    const list = await client().models.list()
    return list.data.map((model) => model.id)
  } catch (error) {
    fail(error)
  }
}

export async function chatCompletion(
  request: NimChatRequest
): Promise<NimChatResult> {
  let completion
  try {
    completion = await client().chat.completions.create(
      requestBody(request),
      requestOptions(request)
    )
  } catch (error) {
    fail(error)
  }

  const message = completion.choices[0]?.message
  const content = message?.content ?? ""
  // NVIDIA NIM only answers with the function calls: the custom calls of the
  // SDK are not part of the protocol we use.
  const toolCalls = readCalls(
    (message?.tool_calls ?? []) as {
      id: string
      function: { name: string; arguments: string }
    }[]
  )
  const reasoning =
    (message as { reasoning_content?: string | null } | undefined)
      ?.reasoning_content ?? null

  if (!content && toolCalls.length === 0) {
    emptyAnswer(reasoning)
  }

  return {
    content,
    reasoning,
    model: completion.model ?? request.model,
    toolCalls,
  }
}

// The streamed answer: the model writes the text as it comes, the caller
// forwards every delta to the browser. The result is the whole answer, ready
// to be persisted.
export async function chatCompletionStream(
  request: NimChatRequest,
  onDelta: (text: string) => void
): Promise<NimChatResult> {
  let stream
  try {
    stream = await client().chat.completions.create(
      { ...requestBody(request), stream: true },
      requestOptions(request)
    )
  } catch (error) {
    fail(error)
  }

  let content = ""
  let reasoning = ""
  let model = request.model
  const calls: { id: string; name: string; arguments: string }[] = []

  try {
    for await (const chunk of stream) {
      model = chunk.model || model
      const delta = chunk.choices[0]?.delta
      if (!delta) {
        continue
      }
      if (delta.content) {
        content += delta.content
        onDelta(delta.content)
      }
      const reasoningDelta = (delta as { reasoning_content?: string | null })
        .reasoning_content
      if (reasoningDelta) {
        reasoning += reasoningDelta
      }
      for (const part of delta.tool_calls ?? []) {
        const index = part.index ?? calls.length
        const slot =
          calls[index] ?? (calls[index] = { id: "", name: "", arguments: "" })
        if (part.id) {
          slot.id = part.id
        }
        if (part.function?.name) {
          slot.name += part.function.name
        }
        if (part.function?.arguments) {
          slot.arguments += part.function.arguments
        }
      }
    }
  } catch (error) {
    fail(error)
  }

  const toolCalls = calls
    .filter((call): call is NonNullable<typeof call> => Boolean(call?.name))
    .map((call) => ({ ...call }))

  if (!content && toolCalls.length === 0) {
    emptyAnswer(reasoning || null)
  }

  return {
    content,
    reasoning: reasoning || null,
    model,
    toolCalls,
  }
}
