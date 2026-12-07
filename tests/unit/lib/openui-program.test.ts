import { describe, expect, it } from "vitest"

import { isProgram, isProgramPending, readableText } from "@/lib/openui-program"

describe("isProgram", () => {
  it("recognises the program the model writes", () => {
    expect(isProgram('root = Card(children: [TextContent("Hello")])')).toBe(
      true
    )
  })

  it("leaves a plain answer alone", () => {
    expect(isProgram("Bonjour, comment puis-je aider ?")).toBe(false)
  })
})

describe("isProgramPending", () => {
  it("waits while the answer can still become a program", () => {
    expect(isProgramPending("")).toBe(true)
    expect(isProgramPending("roo")).toBe(true)
    expect(isProgramPending("root =")).toBe(true)
  })

  it("lets a plain answer through", () => {
    expect(isProgramPending("Bonjour")).toBe(false)
    expect(isProgramPending("rooted in the past")).toBe(false)
  })
})

describe("readableText", () => {
  it("keeps the prose of a program the library cannot draw", () => {
    const program = `root = Card(children: [
      TextContent("The deploy failed on the database step."),
      TextContent("The logs point to a missing migration.")
    ])`

    expect(readableText(program)).toBe(
      "The deploy failed on the database step.\n\nThe logs point to a missing migration."
    )
  })

  it("drops urls, identifiers and enums", () => {
    const program = `root = Card(children: [
      TextContent("Open the run"),
      Button("https://ci.example.com/runs/42", action: "open"),
      TextContent("then retry", tone: "danger")
    ])`

    expect(readableText(program)).toBe("Open the run\n\nthen retry")
  })

  it("drops the values that carry no letter", () => {
    expect(readableText('root = Card(children: [TextContent("42")])')).toBe("")
  })

  it("does not repeat a string the program uses twice", () => {
    expect(
      readableText(
        'root = Card(children: [TextContent("Same line"), TextContent("Same line")])'
      )
    ).toBe("Same line")
  })
})
