import { afterEach, describe, expect, it, vi } from "vitest"

const hasDb = Boolean(process.env.DATABASE_URL)

// The route reads the session from the cookie: the test signs up for real and
// replays the cookie the auth route hands back. Nothing is mocked here.
async function signUp(email: string) {
  const { POST } = await import("@/app/api/auth/[...all]/route")
  const response = await POST(
    new Request("http://localhost:3000/api/auth/sign-up/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
      },
      body: JSON.stringify({
        email,
        password: "SuperSecret123",
        name: "Session Test",
      }),
    })
  )
  expect(response.status).toBe(200)
  const cookie = response.headers
    .getSetCookie()
    .find((value) => value.includes("session_token="))
  expect(cookie).toBeTruthy()
  return cookie!.split(";")[0]
}

function chatRequest(cookie: string) {
  return new Request("http://localhost:3000/api/chat", {
    headers: { Cookie: cookie },
  })
}

describe.skipIf(!hasDb)("chat api session", () => {
  const emails: string[] = []

  const newEmail = () => {
    const email = `session-${crypto.randomUUID()}@example.com`
    emails.push(email)
    return email
  }

  afterEach(async () => {
    vi.unstubAllEnvs()
    if (emails.length === 0) {
      return
    }
    const { prisma } = await import("@/lib/prisma")
    await prisma.user.deleteMany({ where: { email: { in: emails } } })
    emails.length = 0
  })

  it("accepts the session of a signed-in member", async () => {
    const { prisma } = await import("@/lib/prisma")
    const email = newEmail()
    const cookie = await signUp(email)
    await prisma.user.update({
      where: { email },
      data: { role: "EMPLOYEE" },
    })

    const { GET } = await import("@/app/api/chat/route")
    const response = await GET(chatRequest(cookie))

    expect(response.status).toBe(200)
  }, 30_000)

  it("gives the role of the policy at the sign-up", async () => {
    const { prisma } = await import("@/lib/prisma")
    const adminEmail = `admin-${crypto.randomUUID()}@example.com`
    const memberEmail = `member-${crypto.randomUUID()}@example.com`
    emails.push(adminEmail, memberEmail)
    vi.stubEnv("ADMIN_EMAILS", adminEmail)

    await signUp(adminEmail)
    await signUp(memberEmail)

    const admin = await prisma.user.findUnique({ where: { email: adminEmail } })
    const member = await prisma.user.findUnique({
      where: { email: memberEmail },
    })
    expect(admin?.role).toBe("ADMIN")
    expect(member?.role).toBe("PENDING")
  }, 30_000)

  it("refuses a forged cookie", async () => {
    const { GET } = await import("@/app/api/chat/route")
    const response = await GET(
      chatRequest("better-auth.session_token=forged-token")
    )

    expect(response.status).toBe(401)
  }, 30_000)

  it("refuses a member who waits for an administrator", async () => {
    const { prisma } = await import("@/lib/prisma")
    const email = newEmail()
    const cookie = await signUp(email)
    await prisma.user.update({ where: { email }, data: { role: "PENDING" } })

    const { GET } = await import("@/app/api/chat/route")
    const response = await GET(chatRequest(cookie))

    expect(response.status).toBe(403)
  }, 30_000)

  it("lets a member delete their own account", async () => {
    const { prisma } = await import("@/lib/prisma")
    const email = newEmail()
    const cookie = await signUp(email)

    const { POST: deleteUser } = await import("@/app/api/auth/[...all]/route")
    const response = await deleteUser(
      new Request("http://localhost:3000/api/auth/delete-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookie,
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({ password: "SuperSecret123" }),
      })
    )

    expect(response.status).toBe(200)
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull()
  }, 30_000)

  it("lets an administrator manage the roles", async () => {
    const { prisma } = await import("@/lib/prisma")
    const email = newEmail()
    const cookie = await signUp(email)
    await prisma.user.update({ where: { email }, data: { role: "ADMIN" } })

    const { GET, PATCH } = await import("@/app/api/admin/users/route")
    const list = await GET(chatRequest(cookie))
    expect(list.status).toBe(200)

    const member = newEmail()
    const { POST: signUpRoute } = await import("@/app/api/auth/[...all]/route")
    const response = await signUpRoute(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify({
          email: member,
          password: "SuperSecret123",
          name: "Member Test",
        }),
      })
    )
    expect(response.status).toBe(200)

    const memberRow = await prisma.user.findUnique({ where: { email: member } })
    const patch = await PATCH(
      new Request("http://localhost:3000/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ id: memberRow?.id, role: "EMPLOYEE" }),
      })
    )

    expect(patch.status).toBe(200)
    expect(
      await prisma.user.findUnique({ where: { email: member } })
    ).toMatchObject({ role: "EMPLOYEE" })
  }, 30_000)

  it("refuses the role management to a member", async () => {
    const { prisma } = await import("@/lib/prisma")
    const email = newEmail()
    const cookie = await signUp(email)
    await prisma.user.update({ where: { email }, data: { role: "EMPLOYEE" } })

    const { GET } = await import("@/app/api/admin/users/route")
    const response = await GET(chatRequest(cookie))

    expect(response.status).toBe(403)
  }, 30_000)
})
