import { readFile } from "node:fs/promises"
import path from "node:path"

import { describe, expect, it } from "vitest"

import { OPENUI_SYSTEM_PROMPT } from "@/lib/openui-prompt"

describe("OPENUI_SYSTEM_PROMPT", () => {
  it("presents the assistant and the component library to the model", () => {
    expect(OPENUI_SYSTEM_PROMPT).toContain("AI Slaves")
    expect(OPENUI_SYSTEM_PROMPT).toContain("Card")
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

  it("carries the identity and the honesty rule of the platform", () => {
    expect(OPENUI_SYSTEM_PROMPT).toContain("AI Slaves")
    expect(OPENUI_SYSTEM_PROMPT).toContain("Never invent data")
  })

  it("drops the demo habit of inventing plausible data", () => {
    expect(OPENUI_SYSTEM_PROMPT).not.toMatch(/realistic\/plausible data/i)
  })

  it("describes the chat library the browser draws", () => {
    expect(OPENUI_SYSTEM_PROMPT).toContain("FollowUpBlock")
    expect(OPENUI_SYSTEM_PROMPT).toContain("SectionBlock")
  })
})
