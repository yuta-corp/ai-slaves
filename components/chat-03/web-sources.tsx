"use client"

import { IconArrowUpRight, IconWorld } from "@tabler/icons-react"

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { isHttpUrl, type WebSource } from "@/lib/web-sources"

// The pages the web search gave the model for this answer. The model cites
// them in the text; this line is the list behind those citations.
export function WebSources({ sources }: { sources: WebSource[] }) {
  // The model can cite the same page twice: one line per page.
  const valid = sources.filter((source) => isHttpUrl(source.url))
  const unique = valid.filter(
    (source, index) =>
      valid.findIndex((other) => other.url === source.url) === index
  )
  if (unique.length === 0) {
    return null
  }

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <IconWorld stroke={1.8} />
            </TraceIcon>
            <TraceTitle>
              Used {unique.length} {unique.length === 1 ? "source" : "sources"}
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>
        <TraceCollapsibleContent>
          <Trace>
            {unique.map((source) => (
              <a
                className="block min-w-0"
                href={source.url}
                key={source.url}
                rel="noreferrer"
                target="_blank"
              >
                <TraceLine>
                  <TraceTitle className="truncate">
                    {source.title}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </TraceTitle>
                  <TraceIcon>
                    <IconArrowUpRight stroke={1.8} />
                  </TraceIcon>
                </TraceLine>
              </a>
            ))}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}
