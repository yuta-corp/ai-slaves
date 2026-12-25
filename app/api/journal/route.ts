import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// The journal of the agent: the actions it ran, with the decision that
// allowed them.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    return Response.json({ error: "not signed in" }, { status: 401 })
  }

  const entries = await prisma.auditLog.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  return Response.json({
    entries: entries.map((entry) => ({
      id: entry.id,
      connector: entry.connector,
      action: entry.action,
      arguments: entry.arguments,
      decision: entry.decision,
      status: entry.status,
      result: entry.result,
      createdAt: entry.createdAt.toISOString(),
    })),
  })
}
