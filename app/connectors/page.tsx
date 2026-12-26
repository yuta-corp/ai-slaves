import { headers } from "next/headers"
import { redirect } from "next/navigation"

import AppSidebar from "@/components/shadcn-space/blocks/dashboard-shell-01/app-sidebar"
import { ConnectorsPanel } from "@/components/connectors/connectors-panel"
import { auth } from "@/lib/auth"
import { CONNECTORS } from "@/lib/connectors/registry"
import { googleConnection } from "@/lib/google"

// The connectors of the member: the registry says what the agent can do,
// the database says what is plugged in.
export default async function ConnectorsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>
}) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    redirect("/sign-in")
  }

  const connection = await googleConnection(session.user.id)
  const googleConnected = Boolean(connection && !connection.revokedAt)
  const params = await searchParams

  let message: string | null = null
  if (params.connected === "google") {
    message =
      "Your Google account is connected. The agent can now read your emails and your Drive."
  } else if (params.error === "oauth") {
    message = "The connection was cancelled. Nothing was changed."
  } else if (params.error === "google") {
    message =
      "Google refused the connection. Check the client id, the client secret and the redirect URI of the project."
  }

  return (
    <AppSidebar isAdmin={session.user.role === "ADMIN"}>
      <div className="mx-auto w-full max-w-3xl px-6 py-12">
        <h1 className="text-2xl font-semibold tracking-tight">Connectors</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The agent only does what a connector allows. Every token stays on the
          server, and every action that changes something waits for your
          confirmation.
        </p>
        <div className="mt-8">
          <ConnectorsPanel
            connectors={CONNECTORS.map((connector) => ({
              id: connector.id,
              name: connector.name,
              description: connector.description,
              status: connector.status,
              provider: connector.auth.provider ?? null,
              connected:
                connector.auth.provider === "google" ? googleConnected : false,
              actions: connector.actions.map((action) => ({
                id: action.id,
                description: action.description,
                risk: action.risk,
              })),
            }))}
            message={message}
          />
        </div>
      </div>
    </AppSidebar>
  )
}
