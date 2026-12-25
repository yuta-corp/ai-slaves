import { logAudit } from "@/lib/audit"
import { auth } from "@/lib/auth"
import { CONNECTORS } from "@/lib/connectors/registry"
import {
  GOOGLE_SCOPES,
  googleConnection,
  revokeGoogleConnection,
} from "@/lib/google"

// The connectors of the member: the registry says what exists, the database
// says what is connected.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    return Response.json({ error: "not signed in" }, { status: 401 })
  }

  const connection = await googleConnection(session.user.id)
  const googleConnected = Boolean(connection && !connection.revokedAt)

  return Response.json({
    providers: [
      {
        id: "google",
        name: "Google account",
        connected: googleConnected,
        scopes: GOOGLE_SCOPES,
      },
    ],
    connectors: CONNECTORS.map((connector) => ({
      id: connector.id,
      name: connector.name,
      description: connector.description,
      status: connector.status,
      provider: connector.auth.provider ?? null,
      connected: connector.auth.provider === "google" ? googleConnected : false,
      actions: connector.actions.map((action) => ({
        id: action.id,
        description: action.description,
        risk: action.risk,
      })),
    })),
  })
}

// The member unplugs an account: the token is deleted from the server.
export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    return Response.json({ error: "not signed in" }, { status: 401 })
  }

  let body: { provider?: string }
  try {
    body = (await request.json()) as { provider?: string }
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 })
  }
  if (body.provider !== "google") {
    return Response.json({ error: "unknown provider" }, { status: 400 })
  }

  await revokeGoogleConnection(session.user.id)
  await logAudit({
    userId: session.user.id,
    connector: "google",
    action: "disconnect",
    status: "executed",
  })

  return Response.json({ disconnected: true })
}
