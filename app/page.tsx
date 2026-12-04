import Link from "next/link"
import { headers } from "next/headers"

import { cn } from "@/lib/utils"
import { auth } from "@/lib/auth"
import { buttonVariants } from "@/components/ui/button"
import { BlackHoleHeroSection } from "@/components/landing/black-hole-hero-section"
import { canChat } from "@/lib/roles"

// 60/30/10: the void (the canvas) carries the page, the ember of the disc is
// the second voice, and the hot cream of the rim is spent on the button.
export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  const cta = cn(
    buttonVariants({ size: "lg" }),
    "h-11 rounded-full bg-[#FFF3DE] px-6 text-[#1a1208] hover:bg-[#FFE7C0]"
  )

  return (
    <main className="relative min-h-svh overflow-hidden bg-black">
      {/* The hero host carries its own `relative`, so it needs an absolute
          wrapper to cover the page instead of collapsing to zero height. */}
      <div className="absolute inset-0">
        <BlackHoleHeroSection
          exposure={0.95}
          glow={1.1}
          maxDpr={1.5}
          resolution={0.65}
          scrim="left"
          scrimStrength={0.8}
          starBrightness={0.3}
          steps={260}
        />
      </div>
      <div className="relative z-10 flex min-h-svh flex-col justify-end p-8 md:p-14">
        <div className="max-w-lg">
          <p className="text-xs font-medium tracking-[0.3em] text-[#FF9838] uppercase">
            Yuta Corporation
          </p>
          <h1 className="mt-5 text-5xl font-semibold tracking-tight text-[#FFF3DE] md:text-6xl">
            AI Slaves
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-pretty text-[#FFF3DE]/70">
            The internal AI platform of Yuta Corporation: one workspace for
            every company AI usage.
          </p>
          {!session ? (
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link className={cta} href="/sign-up">
                Create an account
              </Link>
              <Link
                className={cn(
                  buttonVariants({ size: "lg", variant: "ghost" }),
                  "h-11 rounded-full border border-[#FFF3DE]/25 px-6 text-[#FFF3DE] hover:bg-[#FFF3DE]/10"
                )}
                href="/sign-in"
              >
                Sign in
              </Link>
            </div>
          ) : canChat(session.user.role) ? (
            <Link className={cn(cta, "mt-8")} href="/chat">
              Open the chat
            </Link>
          ) : (
            <p className="mt-8 max-w-md text-sm leading-relaxed text-[#FFF3DE]/80">
              Your account is waiting for an administrator to grant you the
              access to the platform.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
