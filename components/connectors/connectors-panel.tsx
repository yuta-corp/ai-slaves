"use client"

import {
  IconBrandGoogle,
  IconPlugConnected,
  IconPlugConnectedX,
} from "@tabler/icons-react"
import { useState } from "react"
import { useRouter } from "next/navigation"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export type ConnectorView = {
  id: string
  name: string
  description: string
  status: "available" | "planned"
  provider: string | null
  connected: boolean
  actions: { id: string; description: string; risk: string }[]
}

const riskLabel: Record<string, string> = {
  read: "Read",
  write_safe: "Reversible write",
  write_sensitive: "Sensitive write",
  destructive: "Destructive",
}

// The page of the connectors: a card per service, its state and the actions
// it gives to the agent.
export function ConnectorsPanel({
  connectors,
  message,
}: {
  connectors: ConnectorView[]
  message: string | null
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)

  const disconnect = async () => {
    setBusy(true)
    try {
      await fetch("/api/connectors", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "google" }),
      })
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-4">
      {message && (
        <p className="rounded-lg bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
          {message}
        </p>
      )}

      {connectors.map((connector) => (
        <Card key={connector.id} size="sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              {connector.provider === "google" && (
                <IconBrandGoogle className="size-4" stroke={1.8} />
              )}
              {connector.name}
              {connector.status === "planned" ? (
                <Badge variant="outline">Coming soon</Badge>
              ) : connector.connected ? (
                <Badge variant="secondary">Connected</Badge>
              ) : (
                <Badge variant="outline">Not connected</Badge>
              )}
            </CardTitle>
            <CardDescription className="text-[13px]/5">
              {connector.description}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-1.5">
            {connector.actions.map((action) => (
              <div
                className="flex items-start gap-2 text-[13px]/5"
                key={action.id}
              >
                <Badge className="mt-0.5" variant="ghost">
                  {riskLabel[action.risk] ?? action.risk}
                </Badge>
                <span className="font-mono text-[12px] text-muted-foreground">
                  {action.id}
                </span>
              </div>
            ))}
          </CardContent>
          {connector.provider === "google" && (
            <CardFooter>
              {connector.connected ? (
                <Button
                  disabled={busy}
                  onClick={() => void disconnect()}
                  size="sm"
                  variant="outline"
                >
                  <IconPlugConnectedX className="size-3.5" stroke={1.8} />
                  Disconnect Google
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    // The OAuth dance needs a full navigation: the server
                    // answers with a redirect to Google.
                    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                    window.location.href = "/api/auth/google"
                  }}
                  size="sm"
                >
                  <IconPlugConnected className="size-3.5" stroke={1.8} />
                  Connect Google
                </Button>
              )}
            </CardFooter>
          )}
        </Card>
      ))}
    </div>
  )
}
