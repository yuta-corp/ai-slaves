import { describe, expect, it } from "vitest"

import { isHttpUrl, readSources } from "@/lib/web-sources"

describe("isHttpUrl", () => {
  it("accepts web pages", () => {
    expect(isHttpUrl("https://example.com/article")).toBe(true)
    expect(isHttpUrl("http://example.com")).toBe(true)
  })

  it("refuses other schemes and malformed urls", () => {
    expect(isHttpUrl("javascript:alert(1)")).toBe(false)
    expect(isHttpUrl("data:text/html,hi")).toBe(false)
    expect(isHttpUrl("not a url")).toBe(false)
  })
})

describe("readSources", () => {
  it("reads the stored sources", () => {
    expect(
      readSources([
        { title: "Example", url: "https://example.com" },
        { url: "http://example.org" },
      ])
    ).toEqual([
      { title: "Example", url: "https://example.com" },
      { title: "http://example.org", url: "http://example.org" },
    ])
  })

  it("drops malformed rows instead of breaking the thread", () => {
    expect(readSources("nope")).toBeUndefined()
    expect(
      readSources([
        null,
        { title: "Bad", url: "javascript:alert(1)" },
        { title: "Missing url" },
      ])
    ).toBeUndefined()
  })
})
