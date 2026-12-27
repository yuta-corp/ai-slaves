import Link from "next/link"
import { ArrowRight, type LucideIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { cn } from "@/lib/utils"

export type DashboardMetric = {
  label: string
  value: string
  percentage: string
  isPositive?: boolean
}

export type MainDashboardData = {
  title: string
  description: string
  metrics: DashboardMetric[]
}

export type StatItem = {
  title: string
  value: string
  percentage: string
  icon: LucideIcon
  tone?: "positive" | "warning" | "neutral"
  /** The card leads to this page when it has one. */
  action?: { label: string; href: string }
}

type StatisticsBlockProps = {
  mainDashboard: MainDashboardData
  secondaryStats: StatItem[]
}

function DeltaBadge({
  value,
  positive = true,
}: {
  value: string
  positive?: boolean
}) {
  return (
    <Badge
      className={cn(
        "h-5 rounded-full px-2 font-mono text-[11px] font-medium tabular-nums",
        positive
          ? "bg-[var(--success-soft)] text-[var(--success)]"
          : "bg-destructive/10 text-destructive"
      )}
    >
      {value}
    </Badge>
  )
}

function StatBadge({
  value,
  tone = "neutral",
}: {
  value: string
  tone?: "positive" | "warning" | "neutral"
}) {
  return (
    <Badge
      className={cn(
        "h-5 rounded-full px-2 text-[11px] font-medium",
        tone === "positive" && "bg-[var(--success-soft)] text-[var(--success)]",
        tone === "warning" && "bg-[var(--warning-soft)] text-[var(--warning)]",
        tone === "neutral" && "bg-muted text-muted-foreground"
      )}
    >
      {value}
    </Badge>
  )
}

const StatisticsBlock = ({
  mainDashboard,
  secondaryStats,
}: StatisticsBlockProps) => {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-12">
      <Card className="h-full sm:col-span-2 xl:col-span-6">
        <CardHeader>
          <CardTitle>{mainDashboard.title}</CardTitle>
          <p className="text-[13px]/5 text-muted-foreground">
            {mainDashboard.description}
          </p>
        </CardHeader>
        <CardContent className="flex flex-wrap items-start gap-x-8 gap-y-5">
          {mainDashboard.metrics.map((metric, index) => (
            <div className="flex items-start gap-8" key={metric.label}>
              <div className="flex flex-col gap-1">
                <p className="text-[11px]/4 font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  {metric.label}
                </p>
                <div className="flex items-center gap-2">
                  <p className="font-display text-[32px]/9 font-semibold tracking-[-0.04em] text-card-foreground tabular-nums">
                    {metric.value}
                  </p>
                  <DeltaBadge
                    positive={metric.isPositive}
                    value={metric.percentage}
                  />
                </div>
              </div>
              {index < mainDashboard.metrics.length - 1 && (
                <Separator orientation="vertical" className="mt-1 h-12" />
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {secondaryStats.map((stat) => (
        <Card className="h-full sm:col-span-1 xl:col-span-3" key={stat.title}>
          <CardContent className="flex h-full flex-col justify-between gap-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <p className="text-[11px]/4 font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                  {stat.title}
                </p>
                <p className="font-display text-[30px]/9 font-semibold tracking-[-0.04em] text-card-foreground tabular-nums">
                  {stat.value}
                </p>
              </div>
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                <stat.icon className="size-4" strokeWidth={1.8} />
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatBadge tone={stat.tone} value={stat.percentage} />
              {stat.action && (
                <Link
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12.5px] font-medium text-foreground shadow-[0_1px_2px_rgb(20_23_27/0.04)] transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                  href={stat.action.href}
                >
                  {stat.action.label}
                  <ArrowRight className="size-3.5" strokeWidth={1.8} />
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}

export default StatisticsBlock
