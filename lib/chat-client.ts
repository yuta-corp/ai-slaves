const CLIENT_KEY = "ai-slaves:client"
const SHARE_KEY = "ai-slaves:shares"

// Secret shared by every conversation of this browser: the server scopes the
// reads and the writes with it.
export function getClientToken(): string {
  const stored = window.localStorage.getItem(CLIENT_KEY)
  if (stored) {
    return stored
  }
  const token = crypto.randomUUID()
  window.localStorage.setItem(CLIENT_KEY, token)
  return token
}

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

export function clientHeaders(): HeadersInit {
  const shares = getShareTokens()
  return {
    "X-Chat-Client": getClientToken(),
    ...(shares.length > 0 ? { "X-Chat-Share": shares.join(",") } : {}),
  }
}
