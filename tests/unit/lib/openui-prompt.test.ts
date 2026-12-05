import { readFile } from "node:fs/promises"
import path from "node:path"

import { describe, expect, it } from "vitest"

import { OPENUI_SYSTEM_PROMPT } from "@/lib/openui-prompt"

describe("OPENUI_SYSTEM_PROMPT", () => {
  it("presents the assistant and the component library to the model", () => {
    expect(OPENUI_SYSTEM_PROMPT).toContain("AI Slaves")
    expect(OPENUI_SYSTEM_PROMPT).toContain("Stack")
    expect(OPENUI_SYSTEM_PROMPT).toContain("Table")
  })

  it("describes the library without the React components", async () => {
    // The server sends the prompt to the model: it must not carry the
    // components of the library, only their description.
    const source = await readFile(
      path.resolve(process.cwd(), "lib/openui-prompt.ts"),
      "utf8"
    )

    expect(source).not.toMatch(/from\s+["']@openuidev\/react-ui["']/)
    expect(source).toContain("@openuidev/react-ui/genui-lib/prompt-options")
  })
})
