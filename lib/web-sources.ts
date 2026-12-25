// A page the web search found, as the member sees it: the excerpt stays with
// the model, the screen only carries the title and the link.
export type WebSource = {
  title: string
  url: string
}

/** Only pages served over http(s) are ever offered as a source. */
export function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

/**
 * Reads the sources stored on a message. The column is free-form JSON: a row
 * written by an older build or a manual edit must not break the thread.
 */
export function readSources(value: unknown): WebSource[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }
  const sources: WebSource[] = []
  for (const item of value) {
    if (!item || typeof item !== "object") {
      continue
    }
    const { title, url } = item as { title?: unknown; url?: unknown }
    if (typeof url !== "string" || !isHttpUrl(url)) {
      continue
    }
    sources.push({
      title: typeof title === "string" && title.trim() ? title : url,
      url,
    })
  }
  return sources.length > 0 ? sources : undefined
}
