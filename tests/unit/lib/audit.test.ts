import { describe, expect, it } from "vitest"

import { maskArguments } from "@/lib/audit"

describe("the journal of the agent", () => {
  it("keeps the shape of the arguments but not the contents", () => {
    const masked = maskArguments({
      to: ["claire@example.com"],
      subject: "The contract",
      body: "A very long body that nobody should read in the journal.",
    })

    expect(masked).toEqual({
      to: ["claire@example.com"],
      subject: "The contract",
      body: { redacted: true, length: 56 },
    })
  })

  it("counts the emails instead of listing them all", () => {
    const masked = maskArguments({
      messageIds: ["a", "b", "c"],
    })

    expect(masked).toEqual({ messageIds: { count: 3, ids: ["a", "b", "c"] } })
  })
})
