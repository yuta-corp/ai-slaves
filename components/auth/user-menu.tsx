"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronDown, LogOut, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { authClient } from "@/lib/auth-client"

function initials(name: string, email: string) {
  const source = name.trim() || email.split("@")[0] || "U"
  return source
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Administrator",
  EMPLOYEE: "Member",
  PENDING: "Waiting for access",
}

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

  const { email, name, role } = session.user

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label="Account menu"
            className="h-9 gap-1.5 rounded-full py-1 pr-2 pl-1 text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
            variant="ghost"
          />
        }
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-foreground font-mono text-[11px] font-medium text-background">
          {initials(name ?? "", email)}
        </span>
        <ChevronDown className="size-3.5 opacity-70" strokeWidth={2} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-64 rounded-xl border border-border bg-popover p-1.5 shadow-[var(--chat-shadow)] ring-0"
        sideOffset={8}
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-3 px-2 py-2.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground font-mono text-xs font-medium text-background">
              {initials(name ?? "", email)}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-[13px] font-medium text-foreground">
                {name || "Member"}
              </span>
              <span className="truncate text-[12px] font-normal text-muted-foreground">
                {email}
              </span>
            </span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="my-1" />
        <DropdownMenuGroup className="gap-0.5">
          <div className="px-2 py-1.5 text-[11.5px] text-muted-foreground">
            {ROLE_LABEL[role ?? "PENDING"] ?? role}
          </div>
          {role === "ADMIN" && (
            <DropdownMenuItem
              className="h-8 gap-2.5 rounded-lg px-2 text-[13px]"
              render={<Link href="/admin/users" />}
            >
              <Users className="size-4" strokeWidth={1.8} />
              Members
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="h-8 gap-2.5 rounded-lg px-2 text-[13px]"
            onClick={() => void signOut()}
          >
            <LogOut className="size-4" strokeWidth={1.8} />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
