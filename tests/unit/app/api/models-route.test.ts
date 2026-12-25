import { beforeEach, describe, expect, it, vi } from "vitest"

const session = vi.hoisted(() => ({ active: true, role: "EMPLOYEE" as string }))
const listNimModels = vi.hoisted(() =>
  vi.fn<() => Promise<string[]>>(async () => [])
)
const probeNimModel = vi.hoisted(() =>
  vi.fn<(model: string) => Promise<boolean>>(async () => true)
)

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () =>
        session.active ? { user: { id: "user-a", role: session.role } } : null,
    },
  },
}))

vi.mock("@/lib/nim", () => ({ listNimModels, probeNimModel }))

import { GET } from "@/app/api/models/route"

function request() {
  return new Request("http://localhost/api/models")
}

beforeEach(() => {
  session.active = true
  session.role = "EMPLOYEE"
  listNimModels.mockReset()
  probeNimModel.mockReset()
})

describe("GET /api/models", () => {
  it("rejects a caller who is not signed in", async () => {
    session.active = false
    const response = await GET(request())
    expect(response.status).toBe(401)
  })

  it("rejects a pending user", async () => {
    session.role = "PENDING"
    const response = await GET(request())
    expect(response.status).toBe(403)
  })

  it("answers with the curated models the catalogue still lists", async () => {
    listNimModels.mockResolvedValue([
      "poolside/laguna-xs-2.1",
      "meta/llama-3.3-70b-instruct",
    ])
    const response = await GET(request())
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      models: ["poolside/laguna-xs-2.1"],
    })
  })

  it("drops a model the catalogue lists but does not answer", async () => {
    listNimModels.mockResolvedValue([
      "nvidia/nemotron-3.5-lightning-30b-a3b",
      "poolside/laguna-xs-2.1",
    ])
    probeNimModel.mockImplementation(
      async (model) => model === "nvidia/nemotron-3.5-lightning-30b-a3b"
    )
    const response = await GET(request())
    await expect(response.json()).resolves.toEqual({
      models: ["nvidia/nemotron-3.5-lightning-30b-a3b"],
    })
  })

  it("answers 502 when the catalogue cannot be read", async () => {
    listNimModels.mockRejectedValue(new Error("down"))
    const response = await GET(request())
    expect(response.status).toBe(502)
  })
})
