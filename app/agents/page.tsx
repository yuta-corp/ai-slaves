import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { AgentsRoom } from "@/components/agents/agents-room"
import AppSidebar from "@/components/shadcn-space/blocks/dashboard-shell-01/app-sidebar"
import { auth } from "@/lib/auth"

// The agent's room, behind the platform shell like every page but the
// landing and the sign-in.
export default async function AgentsPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    redirect("/sign-in")
  }

  return (
    <AppSidebar isAdmin={session.user.role === "ADMIN"}>
      <AgentsRoom />
    </AppSidebar>
  )
}
