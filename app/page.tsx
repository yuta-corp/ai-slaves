import Link from "next/link"
import { Button } from "@/components/ui/button"

export default function Page() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-6 text-center">
      <div className="flex max-w-md flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">AI Slaves</h1>
        <p className="text-muted-foreground">
          The internal AI platform of Utah Corporation: one workspace for the
          company AI usage.
        </p>
      </div>
      <Button render={<Link href="/chat" />} size="lg">
        Open the chat
      </Button>
    </main>
  )
}
