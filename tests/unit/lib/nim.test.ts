import { afterEach, describe, expect, it, vi } from "vitest"

import { chatCompletion } from "@/lib/nim"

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
  delete process.env.NVIDIA_API_KEY
  delete process.env.NVIDIA_API_BASE_URL
})

describe("chatCompletion", () => {
  it("posts the chat request to the NIM endpoint", async () => {
    process.env.NVIDIA_API_KEY = "nvapi-test-key"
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
      model: "nvidia/nemotron-3-nano-30b-a3b",
    })

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("https://integrate.api.nvidia.com/v1/chat/completions")
    expect((init.headers as Record<string, string>).Authorization).toBe(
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

  it("honours a custom base url", async () => {
    process.env.NVIDIA_API_KEY = "nvapi-test-key"
    process.env.NVIDIA_API_BASE_URL = "http://localhost:8000/v1/"
    const fetchMock = mockFetch(
      jsonResponse({ choices: [{ message: { content: "ok" } }] })
    )

    await chatCompletion({
      model: "meta/llama-3.3-70b-instruct",
      messages: [{ role: "user", content: "hi" }],
    })

    expect(fetchMock.mock.calls[0][0]).toBe(
      "http://localhost:8000/v1/chat/completions"
    )
  })

  it("throws when the api key is missing", async () => {
    mockFetch(jsonResponse({}))

    await expect(
      chatCompletion({
        model: "meta/llama-3.3-70b-instruct",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow("NVIDIA_API_KEY is not set")
  })

  it("throws with the status and body on an error response", async () => {
    process.env.NVIDIA_API_KEY = "nvapi-test-key"
    mockFetch(new Response("model not found", { status: 404 }))

    await expect(
      chatCompletion({
        model: "does/not-exist",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow("NVIDIA NIM request failed (404): model not found")
  })

  it("throws when the response has no content", async () => {
    process.env.NVIDIA_API_KEY = "nvapi-test-key"
    mockFetch(jsonResponse({ choices: [] }))

    await expect(
      chatCompletion({
        model: "meta/llama-3.3-70b-instruct",
        messages: [{ role: "user", content: "hi" }],
      })
    ).rejects.toThrow("NVIDIA NIM response contained no message content")
  })
})
