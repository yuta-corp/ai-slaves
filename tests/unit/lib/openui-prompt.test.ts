import { describe, expect, it } from "vitest"

import { OPENUI_SYSTEM_PROMPT } from "@/lib/openui-prompt"

describe("OPENUI_SYSTEM_PROMPT", () => {
  it("presents the assistant and the component library to the model", () => {
    expect(OPENUI_SYSTEM_PROMPT).toContain("AI Slaves")
    expect(OPENUI_SYSTEM_PROMPT).toContain("Stack")
    expect(OPENUI_SYSTEM_PROMPT).toContain("Table")
  })

  it("describes the library, not the React components", () => {
    // The server sends the prompt to the model: it must not carry any code.
    expect(OPENUI_SYSTEM_PROMPT).not.toContain("import ")
    expect(OPENUI_SYSTEM_PROMPT).not.toContain("use client")
  })
})
