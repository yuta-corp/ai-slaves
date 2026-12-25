import { NextResponse } from "next/server"

import { auth } from "@/lib/auth"
import { GOOGLE_STATE_COOKIE, authorizationUrl } from "@/lib/google"

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session) {
    return Response.json({ error: "not signed in" }, { status: 401 })
  }

  const origin = new URL(request.url).origin
  const state = crypto.randomUUID()
  const response = NextResponse.redirect(authorizationUrl(origin, state))
  response.cookies.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/auth/google",
    maxAge: 600,
  })
  return response
}
