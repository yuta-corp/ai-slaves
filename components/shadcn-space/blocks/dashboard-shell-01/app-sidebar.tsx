"use client"

import type { CSSProperties, ReactNode } from "react"
import Link from "next/link"

import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarProvider,
} from "@/components/ui/sidebar"
import {
  NavMain,
  type NavItem,
} from "@/components/shadcn-space/blocks/dashboard-shell-01/nav-main"
import { SiteHeader } from "@/components/shadcn-space/blocks/dashboard-shell-01/site-header"
import { YutaLogo } from "@/components/brand/yuta-logo"
import { cn } from "@/lib/utils"
import {
  Bot,
  LayoutDashboard,
  MessageSquare,
  Plug,
  ScrollText,
  Users,
} from "lucide-react"

// The navigation of the platform: the dashboard, the chat, the agents, the
// connectors and the journal. The members belong to the administrators.
const navigation = (isAdmin: boolean): NavItem[] => {
  const company: NavItem[] = isAdmin
    ? [
        { label: "Company", isSection: true },
        { title: "Members", icon: Users, href: "/admin/users" },
      ]
    : []
  return [
    { label: "Workspace", isSection: true },
    { title: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
    { title: "Chat", icon: MessageSquare, href: "/chat" },
    { title: "Agents", icon: Bot, href: "/agents" },
    { title: "Connectors", icon: Plug, href: "/connectors" },
    { title: "Journal", icon: ScrollText, href: "/journal" },
    ...company,
  ]
}

const AppSidebar = ({
  children,
  isAdmin = false,
  conversations,
  className,
  withSiteHeader = true,
}: {
  children: ReactNode
  isAdmin?: boolean
  /** The conversation list, rendered under the nav on the chat. */
  conversations?: ReactNode
  /** Class for the shell, e.g. the chat's warm paper theme. */
  className?: string
  /** The standard top bar; the chat carries its own header instead. */
  withSiteHeader?: boolean
}) => {
  return (
    <SidebarProvider
      className={cn("bg-background", className)}
      style={{ "--sidebar-width": "260px" } as CSSProperties}
    >
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-medium focus:text-primary-foreground focus:outline-none"
        href="#main-content"
      >
        Skip to content
      </a>
      <Sidebar className="border-r border-sidebar-border bg-sidebar">
        <div className="flex h-full min-h-0 flex-col bg-sidebar">
          <SidebarHeader className="px-5 pt-5 pb-4">
            <Link
              className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              href="/dashboard"
            >
              <YutaLogo className="size-8 rounded-[10px] shadow-[0_1px_2px_rgb(20_23_27/0.12)]" />
              <span className="flex flex-col">
                <span className="font-display text-[16px]/5 font-semibold tracking-[-0.03em] text-foreground">
                  AI Slaves
                </span>
                <span className="text-[11px]/4 text-muted-foreground">
                  Yuta Corporation
                </span>
              </span>
            </Link>
          </SidebarHeader>

          <SidebarContent className="gap-0 overflow-hidden px-3 pb-3">
            <NavMain items={navigation(isAdmin)} />
            {conversations && (
              <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-sidebar-border pt-3">
                {conversations}
              </div>
            )}
          </SidebarContent>
        </div>
      </Sidebar>

      <div className="flex min-w-0 flex-1 flex-col">
        {withSiteHeader && (
          <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center border-b border-border bg-background/85 px-4 backdrop-blur-md lg:px-6">
            <SiteHeader />
          </header>
        )}
        <main
          className="flex min-h-0 flex-1 flex-col outline-none"
          id="main-content"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </SidebarProvider>
  )
}

export default AppSidebar
