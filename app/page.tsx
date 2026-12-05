import { headers } from "next/headers"

import { auth } from "@/lib/auth"
import {
  FlooLandingScroll,
  type FlooCtaHref,
  type FlooCtaLabel,
} from "@/components/landing/floo-landing"

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })

  // The call to action follows the session: a visitor signs up, a member
  // opens the chat, and an account that waits for its role lands on the
  // page that explains it.
  let ctaHref: FlooCtaHref = "/sign-up"
  let ctaLabel: FlooCtaLabel = "Get started"
  if (session) {
    ctaHref = "/chat"
    ctaLabel = "Open the chat"
  }

  return (
    <main className="h-svh overflow-hidden">
      <FlooLandingScroll ctaHref={ctaHref} ctaLabel={ctaLabel} />
    </main>
  )
}
