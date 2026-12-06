import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { ArrowRight, type LucideIcon } from "lucide-react"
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
  isPositive?: boolean
  /** The card leads to this page when it has one. */
  action?: { label: string; href: string }
}

type StatisticsBlockProps = {
  mainDashboard: MainDashboardData
  secondaryStats: StatItem[]
}

const StatisticsBlock = ({
  mainDashboard,
  secondaryStats,
}: StatisticsBlockProps) => {
  return (
    <div className="grid h-full grid-cols-12 gap-6">
      <div className="col-span-12 h-full xl:col-span-6">
        <Card className="relative h-full rounded-2xl border p-0 ring-0">
          <CardContent className="p-0">
            <div className="flex flex-col justify-between gap-9 py-4 ps-6">
              <div>
                <p className="text-lg font-medium text-card-foreground">
                  {mainDashboard.title}
                </p>
                <p className="text-xs font-normal text-muted-foreground">
                  {mainDashboard.description}
                </p>
              </div>
              <div className="flex items-center gap-6">
                {mainDashboard.metrics.map((metric, index) => (
                  <div key={index} className="flex items-center gap-6">
                    <div>
                      <p className="text-xs font-normal text-muted-foreground">
                        {metric.label}
                      </p>
                      <div className="flex items-center gap-1">
                        <p className="text-2xl font-medium text-card-foreground">
                          {metric.value}
                        </p>
                        <Badge
                          className={cn(
                            "font-normal text-muted-foreground",
                            metric.isPositive
                              ? "bg-primary/10"
                              : "bg-destructive/10"
                          )}
                        >
                          {metric.percentage}
                        </Badge>
                      </div>
                    </div>
                    {index < mainDashboard.metrics.length - 1 && (
                      <Separator orientation="vertical" className={"h-12"} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      {secondaryStats.map((stat, index) => (
        <div key={index} className="col-span-12 sm:col-span-6 xl:col-span-3">
          <Card className="rounded-2xl border py-6 ring-0">
            <CardContent className="flex items-start justify-between px-6">
              <div className="flex flex-col justify-between gap-5">
                <div className="flex flex-col gap-1">
                  <p className="text-lg font-medium text-card-foreground">
                    {stat.title}
                  </p>
                  <div className="flex items-center gap-2">
                    <p className="text-2xl font-medium text-card-foreground">
                      {stat.value}
                    </p>
                    <Badge
                      className={cn(
                        "font-normal text-muted-foreground",
                        stat.isPositive !== false
                          ? "bg-primary/10"
                          : "bg-destructive/10"
                      )}
                    >
                      {stat.percentage}
                    </Badge>
                  </div>
                </div>
                {stat.action && (
                  <a
                    className="flex h-9 w-fit cursor-pointer items-center gap-1.5 rounded-xl border border-border px-3 text-sm shadow-xs hover:bg-muted"
                    href={stat.action.href}
                  >
                    <span>{stat.action.label}</span>
                    <ArrowRight size={16} />
                  </a>
                )}
              </div>
              <div className="rounded-full p-3 outline">
                <stat.icon size={16} />
              </div>
            </CardContent>
          </Card>
        </div>
      ))}
    </div>
  )
}

export default StatisticsBlock
