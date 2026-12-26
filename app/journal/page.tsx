import { headers } from "next/headers"
import { redirect } from "next/navigation"

import AppSidebar from "@/components/shadcn-space/blocks/dashboard-shell-01/app-sidebar"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

// The journal of the agent: the actions it ran, with the decision that
// allowed them. The contents of the emails never reach it.
export default async function JournalPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    redirect("/sign-in")
  }

  const entries = await prisma.auditLog.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  })

  return (
    <AppSidebar isAdmin={session.user.role === "ADMIN"}>
      <div className="mx-auto w-full max-w-4xl px-6 py-12">
        <h1 className="text-2xl font-semibold tracking-tight">Journal</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The actions of the agent, with the arguments and the decision. The
          tokens and the contents of the emails are never written here.
        </p>
        <div className="mt-8">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Arguments</TableHead>
                <TableHead>Decision</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.length === 0 ? (
                <TableRow>
                  <TableCell className="text-muted-foreground" colSpan={5}>
                    Nothing yet. The journal fills itself with the first action.
                  </TableCell>
                </TableRow>
              ) : (
                entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-muted-foreground">
                      {entry.createdAt.toLocaleString("en-GB")}
                    </TableCell>
                    <TableCell className="font-mono text-[12px]">
                      {entry.action}
                    </TableCell>
                    <TableCell className="max-w-56 truncate font-mono text-[12px] text-muted-foreground">
                      {JSON.stringify(entry.arguments)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {entry.decision
                        ? JSON.stringify(entry.decision)
                        : entry.status}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          entry.status === "executed" ? "secondary" : "outline"
                        }
                      >
                        {entry.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </AppSidebar>
  )
}
