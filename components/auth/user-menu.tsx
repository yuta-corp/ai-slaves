"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"

import { Button, buttonVariants } from "@/components/ui/button"
import { authClient } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

export function UserMenu() {
  const router = useRouter()
  const { data: session } = authClient.useSession()

  if (!session) {
    return null
  }

  const signOut = async () => {
    await authClient.signOut()
    router.push("/")
    router.refresh()
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs text-muted-foreground sm:inline">
        {session.user.email}
      </span>
      {session.user.role === "ADMIN" && (
        <Link
          className={cn(buttonVariants({ size: "sm", variant: "ghost" }))}
          href="/admin/users"
        >
          Members
        </Link>
      )}
      <Button onClick={() => void signOut()} size="sm" variant="ghost">
        Sign out
      </Button>
    </div>
  )
}
