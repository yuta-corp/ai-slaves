import { beforeEach, describe, expect, it, vi } from "vitest"

const { auditCreate } = vi.hoisted(() => ({
  auditCreate: vi.fn(async () => ({})),
}))

vi.mock("@/lib/prisma", () => ({
  prisma: {
    auditLog: { create: auditCreate, count: vi.fn(async () => 0) },
    googleConnection: { findUnique: vi.fn(async () => null) },
  },
}))

import { executeAction } from "@/lib/executor"

const context = { userId: "user-1", conversationId: "conversation-1" }

describe("executeAction", () => {
  beforeEach(() => {
    auditCreate.mockClear()
    vi.stubEnv("JEV_BASE_URL", "")
    vi.stubEnv("JEV_API_KEY", "")
    vi.stubEnv("ALLOW_DESTRUCTIVE", "false")
  })

  it("refuses an action that is not in the registry", async () => {
    const outcome = await executeAction({
      ...context,
      actionId: "gmail_publish_everything",
      input: {},
    })

    expect(outcome.status).toBe("blocked")
  })

  it("refuses the arguments that do not match the schema", async () => {
    const outcome = await executeAction({
      ...context,
      actionId: "gmail_send_email",
      input: { to: ["not-an-email"], subject: "Hi", body: "Hello" },
    })

    expect(outcome.status).toBe("blocked")
  })

  it("waits for the confirmation before it sends an email", async () => {
    const outcome = await executeAction({
      ...context,
      actionId: "gmail_send_email",
      input: {
        to: ["claire@example.com"],
        subject: "Hello",
        body: "How are you?",
      },
    })

    expect(outcome.status).toBe("pending")
    if (outcome.status === "pending") {
      expect(outcome.summary.kind).toBe("send_email")
    }
    // The mail was not sent: the audit only knows the pending action.
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "pending" }),
      })
    )
  })

  it("answers a clear message when the account is not connected", async () => {
    const outcome = await executeAction({
      ...context,
      actionId: "gmail_search_emails",
      input: { query: "is:unread" },
    })

    expect(outcome.status).toBe("failed")
    if (outcome.status === "failed") {
      expect(outcome.reason).toContain("Google")
    }
  })
})
