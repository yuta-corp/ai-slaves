import { getSessionCookie } from "better-auth/cookies"
import { NextResponse, type NextRequest } from "next/server"

// The landing page, the authentication pages and the terms of use are public.
// The API is left to its own route handlers, which validate the session
// themselves.
const PUBLIC_ROUTES = ["/", "/sign-in", "/sign-up", "/terms"]

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isPublic = PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  )
  if (isPublic || pathname.startsWith("/api")) {
    return NextResponse.next()
  }

  // The cookie only proves that a session was opened: every protected action
  // validates the session again on the server.
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
}
