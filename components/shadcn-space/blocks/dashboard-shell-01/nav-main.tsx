"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { LucideIcon } from "lucide-react"

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

export type NavItem =
  // A section of the navigation: a label without a page.
  | { label: string; isSection: true }
  // A page of the navigation.
  | { title: string; icon?: LucideIcon; href: string }

type NavPage = Extract<NavItem, { href: string }>

// The items arrive as a flat list, sections included; group them so every
// section is one list of rows.
function sections(items: NavItem[]) {
  const groups: { label?: string; pages: NavPage[] }[] = []
  for (const item of items) {
    if ("isSection" in item) {
      groups.push({ label: item.label, pages: [] })
    } else {
      if (groups.length === 0) {
        groups.push({ pages: [] })
      }
      groups[groups.length - 1].pages.push(item)
    }
  }
  return groups.filter((group) => group.pages.length > 0)
}

export function NavMain({ items }: { items: NavItem[] }) {
  const pathname = usePathname()

  return (
    <>
      {sections(items).map((group, index) => (
        <SidebarGroup
          className={cn("p-0", index > 0 && "pt-4")}
          key={group.label ?? index}
        >
          {group.label && (
            <SidebarGroupLabel className="h-6 px-3 text-[10.5px] font-semibold tracking-[0.09em] text-muted-foreground/75 uppercase">
              {group.label}
            </SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {group.pages.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href === "/admin/users" &&
                    pathname.startsWith("/admin/users"))
                const Icon = item.icon
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      className={cn(
                        "h-9 gap-2.5 rounded-lg px-3 text-[13.5px] transition-colors",
                        isActive
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent"
                          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                      )}
                      isActive={isActive}
                      render={<Link href={item.href} />}
                      tooltip={item.title}
                    >
                      {Icon && (
                        <Icon
                          className={cn(
                            "size-4 shrink-0",
                            isActive
                              ? "text-[color:var(--sidebar-ring)]"
                              : "text-muted-foreground/80"
                          )}
                          strokeWidth={1.8}
                        />
                      )}
                      <span>{item.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  )
}
