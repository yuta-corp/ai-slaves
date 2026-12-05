import { describe, expect, it } from "vitest"

import { formatUpdated, groupOf, previewOf, toThread } from "@/lib/chat-view"

const now = new Date()

describe("groupOf", () => {
  it("groups the conversations by age", () => {
    expect(groupOf(now)).toBe("today")
    expect(groupOf(new Date(now.getTime() - 26 * 60 * 60 * 1000))).toBe(
      "yesterday"
    )
    expect(groupOf(new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000))).toBe(
      "week"
    )
  })
})

describe("formatUpdated", () => {
  it("formats the age of a conversation", () => {
    expect(formatUpdated(now)).toBe("now")
    expect(formatUpdated(new Date(now.getTime() - 5 * 60 * 1000))).toBe("5m")
    expect(formatUpdated(new Date(now.getTime() - 3 * 60 * 60 * 1000))).toBe(
      "3h"
    )
    expect(
      formatUpdated(new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000))
    ).toBe("2d")
  })
})

describe("toThread", () => {
  it("maps a stored conversation to the sidebar thread", () => {
    const thread = toThread({
      id: "conversation-1",
      title: "Hello there",
      pinned: true,
      archived: false,
      updatedAt: now.toISOString(),
      shareToken: "share-1",
      owned: true,
      messages: [
        {
          id: "message-1",
          role: "USER",
          content: "Hello",
          createdAt: now.toISOString(),
        },
        {
          id: "message-2",
          role: "ASSISTANT",
          content: "Bonjour",
          createdAt: now.toISOString(),
        },
      ],
    })

    expect(thread).toMatchObject({
      id: "conversation-1",
      title: "Hello there",
      preview: "Bonjour",
      group: "today",
      pinned: true,
      archived: false,
      owned: true,
    })
    expect(thread.turns).toEqual([
      {
        id: "message-1",
        role: "user",
        text: "Hello",
        messageId: "message-1",
        day: "today",
      },
      {
        id: "message-2",
        role: "assistant",
        text: "Bonjour",
        messageId: "message-2",
        day: "today",
      },
    ])
  })
})

describe("previewOf", () => {
  it("shows the text of a generated answer, not its code", () => {
    expect(
      previewOf(
        'root = Stack([TextContent("Yuta Corporation Quarterly Sales")])'
      )
    ).toBe("Yuta Corporation Quarterly Sales")
  })

  it("shows the title of a card", () => {
    expect(previewOf('root = Stack([CardHeader("Sales")])')).toBe("Sales")
  })

  it("prefers the title over another string of the program", () => {
    expect(
      previewOf(
        'root = Stack([Icon("circle-dollar-sign"), TextContent("Sales")])'
      )
    ).toBe("Sales")
  })

  it("keeps a plain answer as it is", () => {
    expect(previewOf("Bonjour")).toBe("Bonjour")
  })
})
