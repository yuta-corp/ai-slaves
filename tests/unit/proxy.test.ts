import { NextRequest } from "next/server"
import { describe, expect, it } from "vitest"

import { proxy } from "@/proxy"

function request(path: string, cookie?: string) {
  return new NextRequest(`http://localhost${path}`, {
    headers: cookie ? { cookie } : {},
  })
}

describe("proxy", () => {
  it("leaves the public pages alone", () => {
    for (const path of ["/", "/sign-in", "/sign-up", "/terms"]) {
      const response = proxy(request(path))

      expect(response.status).toBe(200)
      expect(response.headers.get("location")).toBeNull()
    }
  })

  it("redirects to the sign-in page without a session cookie", () => {
    const response = proxy(request("/chat"))

    expect(response.status).toBe(307)
    expect(response.headers.get("location")).toBe("http://localhost/sign-in")
  })

  it("lets the request through with a session cookie", () => {
    const response = proxy(
      request("/chat", "better-auth.session_token=whatever")
    )

    expect(response.status).toBe(200)
    expect(response.headers.get("location")).toBeNull()
  })

  it("leaves the API to its own route handlers", () => {
    const response = proxy(request("/api/chat"))

    expect(response.status).toBe(200)
  })
})
