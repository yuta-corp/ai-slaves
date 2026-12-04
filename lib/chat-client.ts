const SHARE_KEY = "ai-slaves:shares"

// Tokens of the conversations shared with this browser.
export function getShareTokens(): string[] {
  const stored = window.localStorage.getItem(SHARE_KEY)
  if (!stored) {
    return []
  }
  try {
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed)
      ? parsed.filter((t) => typeof t === "string")
      : []
  } catch {
    return []
  }
}

export function rememberShareToken(token: string) {
  const shares = new Set(getShareTokens())
  shares.add(token)
  window.localStorage.setItem(SHARE_KEY, JSON.stringify([...shares]))
}

// The signed-in user is identified by the session cookie: only the share
// tokens travel in a header.
export function chatHeaders(): HeadersInit {
  const shares = getShareTokens()
  return shares.length > 0 ? { "X-Chat-Share": shares.join(",") } : {}
}
