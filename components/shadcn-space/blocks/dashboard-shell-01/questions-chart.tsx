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
    <Card className="w-full gap-6 py-6">
      <CardHeader className="flex flex-col items-start justify-between gap-3 px-6 sm:flex-row sm:items-center">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-lg font-medium">Questions</CardTitle>
          <CardDescription>
            The questions you asked the agents, day by day
          </CardDescription>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--chart-1)]" />
          <p className="text-sm text-muted-foreground">Questions</p>
        </div>
      </CardHeader>
      <CardContent className="px-6">
        <ChartContainer config={chartConfig} className="h-[300px] w-full">
          <BarChart accessibilityLayer data={data}>
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 3"
              stroke="rgba(144, 164, 174, 0.3)"
            />
            <XAxis
              dataKey="day"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              fontSize={12}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              fontSize={12}
              allowDecimals={false}
            />
            <ChartTooltip content={<ChartTooltipContent hideLabel />} />
            <Bar
              dataKey="questions"
              fill="var(--color-questions)"
              radius={[4, 4, 0, 0]}
              barSize={20}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}
