export type TavilyResult = {
  title: string
  url: string
  content: string
  score: number
}

const SEARCH_URL = "https://api.tavily.com/search"

// Enough sources to answer, short enough to fit in the context of the model.
const MAX_RESULTS = 5
const MAX_CONTENT_LENGTH = 600

// The web search of the chat: the key lives in the environment of the
// server, the browser never sees it.
export async function searchWeb(query: string): Promise<TavilyResult[]> {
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
  })

  if (!response.ok) {
    throw new Error(`Tavily request failed (${response.status})`)
  }

  const payload = (await response.json()) as {
    results?: {
      title?: string
      url?: string
      content?: string
      score?: number
    }[]
  }

  return (payload.results ?? [])
    .filter((result) => result.url)
    .map((result) => ({
      title: result.title ?? result.url!,
      url: result.url!,
      content: (result.content ?? "").slice(0, MAX_CONTENT_LENGTH),
      score: result.score ?? 0,
    }))
}

// The sources, as the model reads them: the title, the link and the excerpt.
export function formatResults(results: TavilyResult[]) {
  return results
    .map(
      (result, index) =>
        `${index + 1}. ${result.title}\n${result.url}\n${result.content}`
    )
    .join("\n\n")
}
