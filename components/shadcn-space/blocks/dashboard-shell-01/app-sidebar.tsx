"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  NavMain,
  type NavItem,
} from "@/components/shadcn-space/blocks/dashboard-shell-01/nav-main"
import { SiteHeader } from "@/components/shadcn-space/blocks/dashboard-shell-01/site-header"
import { YutaLogo } from "@/components/brand/yuta-logo"
import {
  Bot,
  LayoutDashboard,
  MessageSquare,
  Plug,
  ScrollText,
  Users,
} from "lucide-react"

// The navigation of the platform: the dashboard, the chat, the connectors
// and the journal. The members belong to the administrators.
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
}: {
  children: ReactNode
  isAdmin?: boolean
}) => {
  return (
    <SidebarProvider>
      <Sidebar className="bg-background px-0 py-4">
        <div className="flex flex-col gap-6 bg-background">
          <SidebarHeader className="px-4 py-0">
            <SidebarMenu>
              <SidebarMenuItem>
                <Link
                  className="flex h-full w-full items-center gap-2.5"
                  href="/dashboard"
                >
                  <YutaLogo className="size-7 rounded-[8px]" />
                  <span className="text-[15px] font-medium tracking-tight">
                    AI Slaves
                  </span>
                </Link>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarHeader>

          <SidebarContent className="gap-0 overflow-hidden px-0">
            <ScrollArea className="h-[calc(100vh-120px)] border-b border-border">
              <div className="px-4">
                <NavMain items={navigation(isAdmin)} />
              </div>
            </ScrollArea>
          </SidebarContent>
        </div>
      </Sidebar>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-50 flex items-center border-b bg-background px-6 py-3">
          <SiteHeader />
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </SidebarProvider>
  )
}

export default AppSidebar
