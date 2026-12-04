import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { isUserRole } from "@/lib/roles"

// Only an administrator reaches the accounts: the sign-up is open to
// everybody, the role is what opens the platform.
async function adminSession(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  return session?.user.role === "ADMIN" ? session : null
}

export async function GET(request: Request) {
  if (!(await adminSession(request))) {
    return Response.json({ error: "not allowed" }, { status: 403 })
  }

  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  })

  return Response.json({
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
    })),
  })
}

export async function PATCH(request: Request) {
  const session = await adminSession(request)
  if (!session) {
    return Response.json({ error: "not allowed" }, { status: 403 })
  }

  let body: { id?: string; role?: string }
  try {
    body = (await request.json()) as { id?: string; role?: string }
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 })
  }
  if (!body.id || !isUserRole(body.role)) {
    return Response.json(
      { error: "id and a valid role are required" },
      { status: 400 }
    )
  }

  // An administrator cannot demote themselves: they would lock the platform.
  if (session.user.id === body.id && body.role !== "ADMIN") {
    return Response.json(
      { error: "you cannot demote yourself" },
      { status: 400 }
    )
  }

  const updated = await prisma.user.updateMany({
    where: { id: body.id },
    data: { role: body.role },
  })
  if (updated.count === 0) {
    return Response.json({ error: "user not found" }, { status: 404 })
  }

  return Response.json({ id: body.id, role: body.role })
}
