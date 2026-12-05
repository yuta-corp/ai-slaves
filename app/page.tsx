import { headers } from "next/headers"

import { auth } from "@/lib/auth"
import { canChat } from "@/lib/roles"
import { FlooLandingScroll } from "@/components/landing/floo-landing"

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  const member = session && canChat(session.user.role)
  const ctaHref = member ? "/chat" : session ? "/sign-in" : "/sign-up"
  const ctaLabel = member
    ? "Open the chat"
    : session
      ? "Sign in"
      : "Get started"

  return (
    <main className="h-svh overflow-hidden">
      <FlooLandingScroll ctaHref={ctaHref} ctaLabel={ctaLabel} />
    </main>
  )
}
