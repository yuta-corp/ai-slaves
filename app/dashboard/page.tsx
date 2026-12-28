import { headers } from "next/headers"
import Link from "next/link"
import { redirect } from "next/navigation"

import AppSidebar from "@/components/shadcn-space/blocks/dashboard-shell-01/app-sidebar"
import StatisticsBlock from "@/components/shadcn-space/blocks/dashboard-shell-01/statistics"
import QuestionsChart, {
  type QuestionsPerDay,
} from "@/components/shadcn-space/blocks/dashboard-shell-01/questions-chart"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { PageContainer, PageHeader } from "@/components/layout/page"
import { Bot, MessageSquare, Users } from "lucide-react"

import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { canChat } from "@/lib/roles"

const DAY = 24 * 60 * 60 * 1000

// The questions of the last fourteen days, one bar per day. The days are
// counted in UTC, like the dates of the messages.
function questionsPerDay(
  messages: { createdAt: Date }[],
  today: Date
): QuestionsPerDay[] {
  const counts = new Map<string, number>()
  for (const message of messages) {
    const key = message.createdAt.toISOString().slice(0, 10)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const start = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate()
  )
  return Array.from({ length: 14 }, (_, index) => {
    const day = new Date(start - (13 - index) * DAY)
    return {
      day: day.toLocaleDateString("en-GB", {
        timeZone: "UTC",
        day: "2-digit",
        month: "2-digit",
      }),
      questions: counts.get(day.toISOString().slice(0, 10)) ?? 0,
    }
  })
}

// The change of the last seven days, in percent.
function variation(current: number, previous: number) {
  if (previous === 0) {
    return current === 0 ? "0%" : "new"
  }
  const change = Math.round(((current - previous) / previous) * 100)
  return `${change > 0 ? "+" : ""}${change}%`
}

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    redirect("/sign-in")
  }
  // The platform is reserved to the members of the company: the others wait
  // for an administrator in the chat.
  if (!canChat(session.user.role)) {
    redirect("/chat")
  }

  const userId = session.user.id
  const now = new Date()
  const week = new Date(now.getTime() - 7 * DAY)
  const fortnight = new Date(now.getTime() - 14 * DAY)
  const own = { conversation: { userId } }

  const [
    conversations,
    previousConversations,
    questions,
    previousQuestions,
    agents,
    members,
    pending,
    recent,
    messages,
  ] = await Promise.all([
    prisma.conversation.count({
      where: { userId, createdAt: { gte: week } },
    }),
    prisma.conversation.count({
      where: { userId, createdAt: { gte: fortnight, lt: week } },
    }),
    prisma.message.count({
      where: { ...own, role: "USER", createdAt: { gte: week } },
    }),
    prisma.message.count({
      where: { ...own, role: "USER", createdAt: { gte: fortnight, lt: week } },
    }),
    prisma.agent.count(),
    prisma.user.count({ where: { role: { in: ["EMPLOYEE", "ADMIN"] } } }),
    prisma.user.count({ where: { role: "PENDING" } }),
    prisma.conversation.findMany({
      where: { userId },
      select: {
        id: true,
        title: true,
        updatedAt: true,
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 8,
    }),
    prisma.message.findMany({
      where: { ...own, role: "USER", createdAt: { gte: fortnight } },
      select: { createdAt: true },
    }),
  ])

  return (
    <AppSidebar isAdmin={session.user.role === "ADMIN"}>
      <PageContainer>
        <PageHeader
          description="The questions you asked the agents this week, and the latest threads."
          title="Dashboard"
        />
        <div>
          <StatisticsBlock
            mainDashboard={{
              title: "Your activity",
              description: "The questions you asked the agents this week",
              metrics: [
                {
                  label: "Conversations",
                  value: String(conversations),
                  percentage: variation(conversations, previousConversations),
                  isPositive: conversations >= previousConversations,
                },
                {
                  label: "Questions",
                  value: String(questions),
                  percentage: variation(questions, previousQuestions),
                  isPositive: questions >= previousQuestions,
                },
              ],
            }}
            secondaryStats={[
              {
                title: "Agents",
                value: String(agents),
                percentage: "of the company",
                tone: "neutral",
                icon: Bot,
              },
              {
                title: "Members",
                value: String(members),
                percentage: `${pending} waiting`,
                tone: pending === 0 ? "positive" : "warning",
                icon: Users,
                action:
                  session.user.role === "ADMIN"
                    ? { label: "Manage the roles", href: "/admin/users" }
                    : { label: "Open the chat", href: "/chat" },
              },
            ]}
          />
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <QuestionsChart data={questionsPerDay(messages, now)} />
          </div>
          <div className="xl:col-span-4">
            <Card className="h-full w-full">
              <CardHeader>
                <CardTitle>Recent</CardTitle>
                <CardDescription>Your latest conversations</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col">
                {recent.length === 0 ? (
                  <Empty className="py-4">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <MessageSquare />
                      </EmptyMedia>
                      <EmptyTitle>No conversation yet</EmptyTitle>
                      <EmptyDescription>
                        Ask the agents something to start a thread.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  recent.map((conversation) => (
                    <Link
                      className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/70 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                      href={`/chat?conversation=${conversation.id}`}
                      key={conversation.id}
                    >
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <MessageSquare className="size-3.5" strokeWidth={1.8} />
                      </span>
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-[13px]/5 font-medium text-foreground">
                          {conversation.title}
                        </span>
                        <span className="truncate text-[11.5px]/4 text-muted-foreground">
                          {conversation._count.messages} messages ·{" "}
                          {conversation.updatedAt.toLocaleDateString("en-GB", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                          })}
                        </span>
                      </span>
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </PageContainer>
    </AppSidebar>
  )
}
