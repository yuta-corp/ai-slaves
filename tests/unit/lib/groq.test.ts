import { afterEach, describe, expect, it, vi } from "vitest"

import { GroqError, transcribe } from "@/lib/groq"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("transcribe", () => {
  it("sends the recording to Groq and returns the text", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk-test")
    const fetch = vi.fn(async () => Response.json({ text: "  Salut  " }))
    vi.stubGlobal("fetch", fetch)

    const text = await transcribe(new Blob(["audio"]), undefined)

    expect(text).toBe("Salut")
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.groq.com/openai/v1/audio/transcriptions")
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer gsk-test"
    )
    const form = init.body as FormData
    expect(form.get("model")).toBe("whisper-large-v3-turbo")
    expect(form.get("temperature")).toBe("0")
    expect(form.get("file")).toBeInstanceOf(Blob)
  })

  it("keeps the name the browser gave the recording", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk-test")
    const fetch = vi.fn(async () => Response.json({ text: "ok" }))
    vi.stubGlobal("fetch", fetch)

    await transcribe(new File(["audio"], "speech.m4a", { type: "audio/mp4" }))

    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    const form = init.body as FormData
    expect((form.get("file") as File).name).toBe("speech.m4a")
  })

  it("follows the configured model", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk-test")
    vi.stubEnv("GROQ_STT_MODEL", "whisper-large-v3")
    const fetch = vi.fn(async () => Response.json({ text: "ok" }))
    vi.stubGlobal("fetch", fetch)

    await transcribe(new Blob(["audio"]))

    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.body as FormData).get("model")).toBe("whisper-large-v3")
  })

  it("fails without a key", async () => {
    vi.stubEnv("GROQ_API_KEY", "")
    await expect(transcribe(new Blob(["audio"]))).rejects.toThrow(
      "GROQ_API_KEY"
    )
  })

  it("turns an upstream failure into an error and keeps its status", async () => {
    vi.stubEnv("GROQ_API_KEY", "gsk-test")
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("invalid key", { status: 401 }))
    )
    const error = await transcribe(new Blob(["audio"])).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(GroqError)
    expect((error as GroqError).status).toBe(401)
  })
})
