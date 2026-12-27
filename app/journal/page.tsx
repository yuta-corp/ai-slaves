import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { ScrollText } from "lucide-react"

import { PageContainer, PageHeader } from "@/components/layout/page"
import AppSidebar from "@/components/shadcn-space/blocks/dashboard-shell-01/app-sidebar"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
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
      <PageContainer>
        <PageHeader
          description="The actions of the agent, with the arguments and the decision. The tokens and the contents of the emails are never written here."
          title="Journal"
        />
        {entries.length === 0 ? (
          <Empty className="min-h-72 border border-solid bg-card">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ScrollText />
              </EmptyMedia>
              <EmptyTitle>Nothing yet</EmptyTitle>
              <EmptyDescription>
                The journal fills itself with the first action of the agent.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <div className="flex flex-col gap-3 md:hidden">
              {entries.map((entry) => (
                <Card key={entry.id} size="sm">
                  <CardContent className="flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <span className="min-w-0 truncate font-mono text-[12px] font-medium">
                        {entry.action}
                      </span>
                      <Badge
                        className={
                          entry.status === "executed"
                            ? "shrink-0 border-transparent bg-[var(--success-soft)] text-[var(--success)]"
                            : "shrink-0 text-muted-foreground"
                        }
                        variant={
                          entry.status === "executed" ? "secondary" : "outline"
                        }
                      >
                        {entry.status}
                      </Badge>
                    </div>
                    <span className="text-[11.5px] text-muted-foreground tabular-nums">
                      {entry.createdAt.toLocaleString("en-GB")}
                    </span>
                    <div className="flex flex-col gap-1 border-t border-border/70 pt-2 font-mono text-[11.5px]/5 text-muted-foreground">
                      <span className="truncate">
                        {JSON.stringify(entry.arguments)}
                      </span>
                      <span className="truncate">
                        {entry.decision
                          ? JSON.stringify(entry.decision)
                          : entry.status}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Card className="hidden overflow-hidden py-0 md:block">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="h-10 pl-4 text-[11.5px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                        When
                      </TableHead>
                      <TableHead className="text-[11.5px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                        Action
                      </TableHead>
                      <TableHead className="text-[11.5px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                        Arguments
                      </TableHead>
                      <TableHead className="text-[11.5px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                        Decision
                      </TableHead>
                      <TableHead className="pr-4 text-[11.5px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                        Result
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="py-3 pl-4 text-[12.5px] text-muted-foreground tabular-nums">
                          {entry.createdAt.toLocaleString("en-GB")}
                        </TableCell>
                        <TableCell className="py-3 font-mono text-[12px] font-medium">
                          {entry.action}
                        </TableCell>
                        <TableCell className="max-w-56 truncate py-3 font-mono text-[12px] text-muted-foreground">
                          {JSON.stringify(entry.arguments)}
                        </TableCell>
                        <TableCell className="max-w-56 truncate py-3 text-[12.5px] text-muted-foreground">
                          {entry.decision
                            ? JSON.stringify(entry.decision)
                            : entry.status}
                        </TableCell>
                        <TableCell className="py-3 pr-4">
                          <Badge
                            className={
                              entry.status === "executed"
                                ? "border-transparent bg-[var(--success-soft)] text-[var(--success)]"
                                : "text-muted-foreground"
                            }
                            variant={
                              entry.status === "executed"
                                ? "secondary"
                                : "outline"
                            }
                          >
                            {entry.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}
      </PageContainer>
    </AppSidebar>
  )
}
