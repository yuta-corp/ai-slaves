"use client"

import {
  IconBrandGoogle,
  IconPlugConnected,
  IconPlugConnectedX,
} from "@tabler/icons-react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Check } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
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
import { cn } from "@/lib/utils"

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

const riskTone: Record<string, string> = {
  read: "bg-muted text-muted-foreground",
  write_safe: "bg-muted text-muted-foreground",
  write_sensitive: "bg-[var(--warning-soft)] text-[var(--warning)]",
  destructive: "bg-destructive/10 text-destructive",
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
    <div className="flex flex-col gap-5">
      {message && (
        <Alert className="border-border bg-card">
          <Check className="text-[var(--ring)]" strokeWidth={2} />
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {connectors.map((connector) => (
          <Card className="h-full" key={connector.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-border bg-muted/60 text-foreground">
                    {connector.provider === "google" ? (
                      <IconBrandGoogle className="size-4" stroke={1.8} />
                    ) : (
                      <span className="font-display text-[13px] font-semibold">
                        {connector.name.slice(0, 1)}
                      </span>
                    )}
                  </span>
                  <CardTitle className="truncate">{connector.name}</CardTitle>
                </div>
                {connector.status === "planned" ? (
                  <Badge className="shrink-0" variant="outline">
                    Coming soon
                  </Badge>
                ) : connector.connected ? (
                  <Badge
                    className="shrink-0 border-transparent bg-[var(--success-soft)] text-[var(--success)]"
                    variant="secondary"
                  >
                    <span className="size-1.5 rounded-full bg-current" />
                    Connected
                  </Badge>
                ) : (
                  <Badge className="shrink-0" variant="outline">
                    Not connected
                  </Badge>
                )}
              </div>
              <CardDescription>{connector.description}</CardDescription>
            </CardHeader>
            <CardContent className="flex-1">
              <ul className="flex flex-col divide-y divide-border/70 overflow-hidden rounded-xl border border-border bg-muted/25">
                {connector.actions.map((action) => (
                  <li
                    className="flex items-start gap-3 px-3 py-2.5"
                    key={action.id}
                  >
                    <Badge
                      className={cn(
                        "mt-0.5 shrink-0 border-transparent font-medium",
                        riskTone[action.risk] ??
                          "bg-muted text-muted-foreground"
                      )}
                      variant="secondary"
                    >
                      {riskLabel[action.risk] ?? action.risk}
                    </Badge>
                    <span className="min-w-0 truncate font-mono text-[11.5px]/5 text-muted-foreground">
                      {action.id}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
            {connector.provider === "google" && (
              <CardFooter className="bg-muted/30">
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
    </div>
  )
}
