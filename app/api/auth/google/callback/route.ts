import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { auth } from "@/lib/auth"
import {
  GOOGLE_STATE_COOKIE,
  exchangeCode,
  saveGoogleConnection,
} from "@/lib/google"

// The callback of Google: the code buys a refresh token, the token is
// encrypted and stays on the server.
export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  const url = new URL(request.url)
  if (!session) {
    return NextResponse.redirect(new URL("/sign-in", url))
  }

  const code = url.searchParams.get("code")
  const state = url.searchParams.get("state")
  const store = await cookies()
  const expected = store.get(GOOGLE_STATE_COOKIE)?.value

  if (!code || !state || !expected || state !== expected) {
    return NextResponse.redirect(new URL("/connectors?error=oauth", url))
  }
  store.set(GOOGLE_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 0,
  })

  try {
    const tokens = await exchangeCode(code, url.origin)
    await saveGoogleConnection(session.user.id, tokens)
  } catch {
    return NextResponse.redirect(new URL("/connectors?error=google", url))
  }

  return NextResponse.redirect(new URL("/connectors?connected=google", url))
}
