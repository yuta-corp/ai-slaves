import { isHttpUrl } from "@/lib/web-sources"

export type { WebSource } from "@/lib/web-sources"

export type TavilyResult = {
  title: string
  url: string
  content: string
}

const SEARCH_URL = "https://api.tavily.com/search"

// Enough sources to answer, short enough to fit in the context of the model.
const MAX_RESULTS = 5
const MAX_CONTENT_LENGTH = 600

// The web search of the chat: the key lives in the environment of the
// server, the browser never sees it. The signal of the request stops it
// when the user presses stop.
export async function searchWeb(
  query: string,
  signal?: AbortSignal
): Promise<TavilyResult[]> {
  const apiKey = process.env.TAVILY_API_KEY
  if (!apiKey) {
    throw new Error("TAVILY_API_KEY is not set")
  }

  const response = await fetch(SEARCH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      max_results: MAX_RESULTS,
      search_depth: "basic",
      include_answer: false,
    }),
    signal,
  })

  if (!response.ok) {
    throw new Error(`Tavily request failed (${response.status})`)
  }

  const payload = (await response.json()) as {
    results?: {
      title?: string
      url?: string
      content?: string
    }[]
  }

  return (payload.results ?? [])
    .filter((result) => result.url && isHttpUrl(result.url))
    .slice(0, MAX_RESULTS)
    .map((result) => ({
      title: result.title ?? result.url!,
      url: result.url!,
      content: (result.content ?? "").slice(0, MAX_CONTENT_LENGTH),
    }))
}

// The pages are not trusted: an angle bracket in an excerpt could close the
// tag that frames the sources in the prompt of the model.
const escape = (text: string) =>
  text.replace(/</g, "&lt;").replace(/>/g, "&gt;")

// The sources, as the model reads them: the title, the link and the excerpt.
export function formatResults(results: TavilyResult[]) {
  return results
    .map(
      (result, index) =>
        `${index + 1}. ${escape(result.title)}\n${escape(result.url)}\n${escape(result.content)}`
    )
    .join("\n\n")
}
