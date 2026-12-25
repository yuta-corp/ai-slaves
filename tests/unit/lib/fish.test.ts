import { afterEach, describe, expect, it, vi } from "vitest"

import { FishError, speak, speakable, transcribe } from "@/lib/fish"

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("speakable", () => {
  it("keeps plain text as written", () => {
    expect(speakable("  Bonjour tout le monde.  ")).toBe(
      "Bonjour tout le monde."
    )
  })

  it("reads a program as the strings it carries", () => {
    const program = `root = Card([Text("The report is ready")])
"https://example.com"`
    expect(speakable(program)).toBe("The report is ready")
  })
})

describe("speak", () => {
  it("sends the voice and returns the audio", async () => {
    vi.stubEnv("FISH_AUDIO_API_KEY", "key")
    vi.stubEnv("FISH_AUDIO_VOICE_ID", "voice-1")
    const fetch = vi.fn(async () => {
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg" },
      })
    })
    vi.stubGlobal("fetch", fetch)

    const result = await speak("Bonjour")

    expect(result.contentType).toBe("audio/mpeg")
    expect(new Uint8Array(result.audio)).toEqual(new Uint8Array([1, 2, 3]))
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer key"
    )
    expect(JSON.parse(String(init.body))).toMatchObject({
      text: "Bonjour",
      reference_id: "voice-1",
      format: "mp3",
    })
  })

  it("fails without a key", async () => {
    vi.stubEnv("FISH_AUDIO_API_KEY", "")
    await expect(speak("Bonjour")).rejects.toThrow("FISH_AUDIO_API_KEY")
  })

  it("turns an upstream failure into an error", async () => {
    vi.stubEnv("FISH_AUDIO_API_KEY", "key")
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 401 }))
    )
    await expect(speak("Bonjour")).rejects.toThrow("Fish Audio")
  })

  it("keeps the upstream status on the error", async () => {
    vi.stubEnv("FISH_AUDIO_API_KEY", "key")
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("empty balance", { status: 402 }))
    )
    const error = await speak("Bonjour").catch((e: unknown) => e)
    expect(error).toBeInstanceOf(FishError)
    expect((error as FishError).status).toBe(402)
  })
})

describe("transcribe", () => {
  it("sends the recording and returns the text", async () => {
    vi.stubEnv("FISH_AUDIO_API_KEY", "key")
    const fetch = vi.fn(async () => Response.json({ text: "  Salut  " }))
    vi.stubGlobal("fetch", fetch)

    const text = await transcribe(new Blob(["audio"]), undefined)

    expect(text).toBe("Salut")
    const [, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.body).toBeInstanceOf(FormData)
  })
})
