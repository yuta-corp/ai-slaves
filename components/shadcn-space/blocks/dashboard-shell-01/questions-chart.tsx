"use client"

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"

// One bar per day: the questions the user asked the agents.
export type QuestionsPerDay = {
  day: string
  questions: number
}

const chartConfig = {
  questions: {
    label: "Questions",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig

export default function QuestionsChart({ data }: { data: QuestionsPerDay[] }) {
  return (
    <Card className="h-full w-full gap-5">
      <CardHeader className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-1">
          <CardTitle>Questions</CardTitle>
          <CardDescription>
            The questions you asked the agents, day by day
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-[var(--chart-1)]" />
          <p className="text-[12.5px] text-muted-foreground">Questions</p>
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-[260px] w-full">
          <BarChart accessibilityLayer data={data}>
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
              stroke="color-mix(in srgb, var(--border) 80%, transparent)"
            />
            <XAxis
              dataKey="day"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              fontSize={11}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              fontSize={11}
              allowDecimals={false}
            />
            <ChartTooltip content={<ChartTooltipContent hideLabel />} />
            <Bar
              dataKey="questions"
              fill="var(--color-questions)"
              radius={[5, 5, 2, 2]}
              barSize={18}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
