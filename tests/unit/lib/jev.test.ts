import { afterEach, describe, expect, it, vi } from "vitest"

import { decide, jevConfigured, routeIntent } from "@/lib/jev"

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

describe("jev", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("stays quiet when it is not configured", async () => {
    vi.stubEnv("JEV_BASE_URL", "")
    vi.stubEnv("JEV_API_KEY", "")

    expect(jevConfigured()).toBe(false)
    expect(
      await decide({
        task: "route_intent",
        state: null,
        question: "read my emails",
        choices: ["emails"],
      })
    ).toBeNull()
  })

  it("reads the decision of the service", async () => {
    vi.stubEnv("JEV_BASE_URL", "https://jev.test")
    vi.stubEnv("JEV_API_KEY", "jev-test-key")
    const fetchMock = vi.fn(async () =>
      jsonResponse({ choice: "emails", confidence: 0.92 })
    )
    vi.stubGlobal("fetch", fetchMock)

    const decision = await routeIntent("read my emails", ["emails", "github"])

    expect(decision?.choice).toBe("emails")
    expect(decision?.confidence).toBe(0.92)
    expect(fetchMock).toHaveBeenCalledWith(
      "https://jev.test/decide",
      expect.objectContaining({ method: "POST" })
    )
  })

  it("falls back when the service answers something else", async () => {
    vi.stubEnv("JEV_BASE_URL", "https://jev.test")
    vi.stubEnv("JEV_API_KEY", "jev-test-key")
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ choice: "emails", confidence: 12 }))
    )

    expect(
      await decide({
        task: "route_intent",
        state: null,
        question: "read my emails",
        choices: ["emails"],
      })
    ).toBeNull()
  })

  it("falls back when the service is down", async () => {
    vi.stubEnv("JEV_BASE_URL", "https://jev.test")
    vi.stubEnv("JEV_API_KEY", "jev-test-key")
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({}, 500))
    )

    expect(
      await decide({
        task: "risk_check",
        state: null,
        question: "is it safe?",
        choices: ["allow", "block"],
      })
    ).toBeNull()
  })
})
