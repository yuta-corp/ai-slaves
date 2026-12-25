import { afterEach, describe, expect, it, vi } from "vitest"

import {
  chatCompletion,
  chatCompletionStream,
  listNimModels,
  probeNimModel,
} from "@/lib/nim"

function mockFetch(response: Response) {
  const fetchMock = vi.fn<
    (url: string, init: RequestInit) => Promise<Response>
  >(async () => response)
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

function jsonResponse(body: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe("listNimModels", () => {
  it("returns the model ids the catalogue publishes", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockFetch(
      jsonResponse({
        object: "list",
        data: [
          { id: "poolside/laguna-xs-2.1", object: "model" },
          { id: "nvidia/nemotron-3.5-lightning-30b-a3b", object: "model" },
        ],
      })
    )

    await expect(listNimModels()).resolves.toEqual([
      "poolside/laguna-xs-2.1",
      "nvidia/nemotron-3.5-lightning-30b-a3b",
    ])
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://integrate.api.nvidia.com/v1/models"
    )
  })
})

describe("probeNimModel", () => {
  it("reports true when a tiny completion succeeds", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockFetch(jsonResponse({ choices: [{ message: { content: "ok" } }] }))

    await expect(
      probeNimModel("nvidia/nemotron-3.5-lightning-30b-a3b")
    ).resolves.toBe(true)
  })

  it("reports false when the model refuses the request", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockFetch(new Response("gone", { status: 410 }))

    await expect(
      probeNimModel("mistralai/mistral-large-4-1t-a52b")
    ).resolves.toBe(false)
  })
})

describe("chatCompletion", () => {
  it("posts the chat request to the NIM endpoint", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockFetch(
      jsonResponse({
        model: "nvidia/nemotron-3-nano-30b-a3b",
        choices: [{ message: { content: "ready" } }],
      })
    )

    const result = await chatCompletion({
      model: "nvidia/nemotron-3-nano-30b-a3b",
      messages: [
        { role: "user", content: "Reply with the single word: ready" },
      ],
      temperature: 0.2,
      maxTokens: 16,
    })

    expect(result).toEqual({
      content: "ready",
      reasoning: null,
      model: "nvidia/nemotron-3-nano-30b-a3b",
      toolCalls: [],
    })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions")
    expect(new Headers(init.headers as HeadersInit).get("Authorization")).toBe(
      "Bearer nvapi-test-key"
    )
    expect(JSON.parse(init.body as string)).toEqual({
      model: "nvidia/nemotron-3-nano-30b-a3b",
      messages: [
        { role: "user", content: "Reply with the single word: ready" },
      ],
      temperature: 0.2,
      max_tokens: 16,
    })
  })

  it("honours a custom base url and omits unset options", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    vi.stubEnv("NVIDIA_NIM_BASE_URL", "http://localhost:8000/v1/")
    const fetchMock = mockFetch(
      jsonResponse({ choices: [{ message: { content: "ok" } }] })
    )

    await chatCompletion({
      model: "meta/llama-3.3-70b-instruct",
      messages: [{ role: "user", content: "hi" }],
    })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("http://localhost:8000/v1/chat/completions")
    expect(JSON.parse(init.body as string)).toEqual({
      model: "meta/llama-3.3-70b-instruct",
      messages: [{ role: "user", content: "hi" }],
    })
  })

  it("returns the reasoning content when the model exposes it", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockFetch(
      jsonResponse({
        choices: [
          {
            message: {
              content: "ready",
              reasoning_content: "The user wants a single word.",
            },
          },
        ],
      })
    )

    const result = await chatCompletion({
      model: "nvidia/nemotron-3.5-lightning-30b-a3b",
      messages: [{ role: "user", content: "Say ok" }],
    })

    expect(result.reasoning).toBe("The user wants a single word.")
  })

  it("throws when the api key is missing", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", undefined)
    const fetchMock = mockFetch(jsonResponse({}))

    await expect(
      chatCompletion({
        model: "meta/llama-3.3-70b-instruct",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow("NVIDIA_NIM_API_KEY is not set")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("throws with the status and body on an error response", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockFetch(new Response("model not found", { status: 404 }))

    await expect(
      chatCompletion({
        model: "does/not-exist",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow("NVIDIA NIM request failed (404): model not found")
  })

  it("throws when the response has no content", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockFetch(jsonResponse({ choices: [] }))

    await expect(
      chatCompletion({
        model: "meta/llama-3.3-70b-instruct",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow("NVIDIA NIM response contained no message content")
  })
})

function sseResponse(chunks: unknown[]) {
  const body = chunks
    .map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`)
    .concat("data: [DONE]\n\n")
    .join("")
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  })
}

describe("chatCompletionStream", () => {
  it("forwards every delta and returns the whole answer", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    const fetchMock = mockFetch(
      sseResponse([
        {
          model: "nvidia/nemotron-3.5-bolt-e4b",
          choices: [{ delta: { content: "Bon" } }],
        },
        {
          model: "nvidia/nemotron-3.5-bolt-e4b",
          choices: [{ delta: { content: "jour" } }],
        },
      ])
    )

    const deltas: string[] = []
    const result = await chatCompletionStream(
      {
        model: "nvidia/nemotron-3.5-bolt-e4b",
        messages: [{ role: "user", content: "Dis bonjour" }],
      },
      (text) => deltas.push(text)
    )

    expect(deltas).toEqual(["Bon", "jour"])
    expect(result).toEqual({
      content: "Bonjour",
      reasoning: null,
      model: "nvidia/nemotron-3.5-bolt-e4b",
      toolCalls: [],
    })

    const [, init] = fetchMock.mock.calls[0]
    expect(JSON.parse(init.body as string)).toMatchObject({ stream: true })
  })

  it("assembles the tool calls the stream splits into fragments", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockFetch(
      sseResponse([
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: "call_1",
                    function: {
                      name: "gmail_",
                      arguments: '{"q":',
                    },
                  },
                ],
              },
            },
          ],
        },
        {
          choices: [
            {
              delta: {
                tool_calls: [
                  { index: 0, function: { name: "search", arguments: '"x"}' } },
                ],
              },
            },
          ],
        },
      ])
    )

    const result = await chatCompletionStream(
      {
        model: "nvidia/nemotron-3.5-bolt-e4b",
        messages: [{ role: "user", content: "Cherche" }],
      },
      () => {}
    )

    expect(result.toolCalls).toEqual([
      { id: "call_1", name: "gmail_search", arguments: '{"q":"x"}' },
    ])
  })

  it("throws when the stream carries neither text nor a call", async () => {
    vi.stubEnv("NVIDIA_NIM_API_KEY", "nvapi-test-key")
    mockFetch(sseResponse([{ choices: [{ delta: {} }] }]))

    await expect(
      chatCompletionStream(
        {
          model: "meta/llama-3.3-70b-instruct",
          messages: [{ role: "user", content: "hi" }],
        },
        () => {}
      )
    ).rejects.toThrow("NVIDIA NIM response contained no message content")
  })
})
