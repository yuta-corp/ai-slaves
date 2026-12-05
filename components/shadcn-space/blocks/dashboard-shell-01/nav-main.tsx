"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { LucideIcon } from "lucide-react"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

export type NavItem = {
  // A section of the navigation: a label without a page.
  label?: string
  isSection?: boolean
  // A page of the navigation.
  title?: string
  icon?: LucideIcon
  href?: string
}

export function NavMain({ items }: { items: NavItem[] }) {
  const pathname = usePathname()

  return (
    <>
      {items.map((item) => {
        if (item.isSection && item.label) {
          return (
            <SidebarGroup key={item.label} className="p-0 pt-5 first:pt-0">
              <SidebarGroupLabel className="p-0 text-xs font-medium text-sidebar-foreground uppercase">
                {item.label}
              </SidebarGroupLabel>
            </SidebarGroup>
          )
        }
        if (!item.title) {
          return null
        }
        const isActive = pathname === item.href
        return (
          <SidebarGroup key={item.title} className="p-0">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={item.title}
                  className={cn(
                    "h-9 rounded-lg px-3 py-2 text-sm",
                    isActive &&
                      "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground"
                  )}
                >
                  {item.icon && <item.icon />}
                  <Link href={item.href ?? "#"} className="w-full">
                    {item.title}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        )
      })}
    </>
  )
}
