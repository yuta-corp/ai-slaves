import { describe, expect, it } from "vitest"

import {
  ACTIONS,
  CONNECTORS,
  actionById,
  toolsFor,
} from "@/lib/connectors/registry"
import { escalate } from "@/lib/connectors/types"

describe("the registry of the connectors", () => {
  it("gives every action a unique name", () => {
    const names = ACTIONS.map((action) => action.id)
    expect(new Set(names).size).toBe(names.length)
  })

  it("gives every action a description and a schema", () => {
    for (const action of ACTIONS) {
      expect(action.description.length).toBeGreaterThan(10)
      expect(action.inputSchema).toBeDefined()
    }
  })

  it("keeps the planned connectors out of the tools", () => {
    const tools = toolsFor(["gmail"])
    expect(tools.length).toBeGreaterThan(0)
    expect(tools.every((tool) => tool.function.name.startsWith("gmail_"))).toBe(
      true
    )
  })

  it("builds a JSON schema the model can read", () => {
    const action = actionById("gmail_send_email")
    expect(action).toBeDefined()
    const tools = toolsFor(["gmail"])
    const tool = tools.find((item) => item.function.name === "gmail_send_email")
    expect(tool?.function.parameters).toMatchObject({ type: "object" })
  })

  it("knows the connectors of the later phases", () => {
    expect(CONNECTORS.map((connector) => connector.id)).toEqual([
      "gmail",
      "drive",
      "github",
      "vercel",
      "neon",
      "prospection",
    ])
    const planned = CONNECTORS.filter(
      (connector) => connector.status === "planned"
    )
    expect(planned.length).toBe(4)
  })
})

describe("the levels of risk", () => {
  it("only grows", () => {
    expect(escalate("read", "write_sensitive")).toBe("write_sensitive")
    expect(escalate("write_sensitive", "read")).toBe("write_sensitive")
    expect(escalate("write_safe", "write_safe")).toBe("write_safe")
  })
})
