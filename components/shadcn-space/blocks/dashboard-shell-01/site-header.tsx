"use client"

import { usePathname } from "next/navigation"

import { SidebarTrigger } from "@/components/ui/sidebar"
import { UserMenu } from "@/components/auth/user-menu"

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/chat": "Chat",
  "/agents": "Agents",
  "/connectors": "Connectors",
  "/journal": "Journal",
  "/admin/users": "Members",
}

export function SiteHeader() {
  const pathname = usePathname()
  const title =
    TITLES[pathname] ??
    TITLES[
      Object.keys(TITLES).find((path) => pathname.startsWith(`${path}/`)) ?? ""
    ]

  return (
    <div className="flex w-full items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <SidebarTrigger className="-ml-1 size-8 rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground" />
        {title && (
          <span className="flex min-w-0 items-center gap-1.5 text-[13px]">
            <span className="hidden text-muted-foreground sm:inline">
              {title === "Members" ? "Company" : "Workspace"}
            </span>
            <span className="hidden text-border sm:inline" aria-hidden>
              /
            </span>
            <span className="truncate font-medium text-foreground">
              {title}
            </span>
          </span>
        )}
      </div>
      <UserMenu />
    </div>
  )
}
