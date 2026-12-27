"use client"

import {
  IconArchive,
  IconDots,
  IconPencil,
  IconPin,
  IconPlus,
  IconSearch,
  IconShare,
  IconTrash,
} from "@tabler/icons-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Kbd } from "@/components/ui/kbd"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import type { Thread } from "@/components/chat-03/conversation"

const groups: { key: Thread["group"] | "archived"; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "week", label: "Previous 7 days" },
  { key: "archived", label: "Archived" },
]

const item = "h-8 gap-2.5 rounded-md px-2.5 text-[13px]"

export type ThreadUpdate = {
  title?: string
  pinned?: boolean
  archived?: boolean
}

type Props = {
  threads: Thread[]
  activeId: string | null
  onSelect: (id: string) => void
  onNew: () => void
  onSearch: () => void
  onUpdate: (id: string, update: ThreadUpdate) => void
  onShare: (id: string) => void
  onDelete: (id: string) => void
}

// The conversation list, rendered inside the platform sidebar on /chat: the
// new-chat and search actions on top, the threads grouped below. The nav links
// live in the sidebar itself, so they are not repeated here.
export function ChatConversations({
  threads,
  activeId,
  onSelect,
  onNew,
  onSearch,
  onUpdate,
  onShare,
  onDelete,
}: Props) {
  const [renameId, setRenameId] = useState<string | null>(null)
  const [name, setName] = useState("")

  const commitRename = () => {
    if (renameId && name.trim()) {
      onUpdate(renameId, { title: name.trim() })
    }
    setRenameId(null)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-col gap-2 pb-2">
        <Button className="h-9 rounded-lg text-[13px]" onClick={onNew}>
          <IconPlus className="size-3.5" stroke={2.2} />
          New chat
        </Button>
        <button
          className="flex h-9 items-center gap-2 rounded-lg border border-border bg-transparent pr-1.5 pl-2.5 text-[13px] text-muted-foreground transition-colors outline-none hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          onClick={onSearch}
          type="button"
        >
          <IconSearch className="size-3.5" stroke={2} />
          <span className="grow text-left">Search chats</span>
          <Kbd className="h-4.5 border border-border bg-sidebar px-1.25 text-[10px]">
            ⌘K
          </Kbd>
        </button>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-0 pb-2">
          {groups.map(({ key, label }) => {
            const list = threads.filter((t) =>
              key === "archived" ? t.archived : !t.archived && t.group === key
            )
            if (list.length === 0) {
              return null
            }
            return (
              <SidebarGroup className="p-0 pb-2" key={key}>
                <SidebarGroupLabel className="h-6 px-2 text-[10.5px] font-semibold tracking-[0.09em] text-muted-foreground/75 uppercase">
                  {label}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu className="gap-0.5">
                    {list.map((t) => (
                      <SidebarMenuItem key={t.id}>
                        {renameId === t.id ? (
                          <input
                            aria-label="Thread name"
                            autoFocus
                            className="h-7 w-full rounded-md border border-primary bg-background px-2 text-[13px] ring-3 ring-primary/20 outline-none"
                            onBlur={commitRename}
                            onChange={(e) => setName(e.target.value)}
                            onFocus={(e) => e.target.select()}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                commitRename()
                              }
                              if (e.key === "Escape") {
                                setRenameId(null)
                              }
                            }}
                            value={name}
                          />
                        ) : (
                          <>
                            <SidebarMenuButton
                              className="h-8 gap-2.5 rounded-lg py-0 pr-9 pl-2.5 text-[13px] text-muted-foreground data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground"
                              isActive={t.id === activeId}
                              onClick={() => onSelect(t.id)}
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                {t.pinned && (
                                  <IconPin
                                    className="size-3 shrink-0"
                                    stroke={1.8}
                                  />
                                )}
                                <span className="truncate">{t.title}</span>
                              </span>
                            </SidebarMenuButton>
                            <SidebarMenuBadge className="top-1.5! right-1.5 font-mono text-[10.5px] font-normal text-muted-foreground/70 group-focus-within/menu-item:opacity-0 group-hover/menu-item:opacity-0 group-has-aria-expanded/menu-item:opacity-0">
                              {t.updated}
                            </SidebarMenuBadge>
                            {t.owned !== false && (
                              <DropdownMenu>
                                <DropdownMenuTrigger
                                  render={
                                    <SidebarMenuAction
                                      aria-label="Thread actions"
                                      className="top-1! text-muted-foreground"
                                      showOnHover
                                    />
                                  }
                                >
                                  <IconDots className="size-3.5" />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                  align="start"
                                  className="w-48 rounded-xl p-1.5"
                                  finalFocus={false}
                                  side="bottom"
                                  sideOffset={6}
                                >
                                  <DropdownMenuGroup className="flex flex-col gap-0.5">
                                    <DropdownMenuItem
                                      className={item}
                                      onClick={() =>
                                        onUpdate(t.id, { pinned: !t.pinned })
                                      }
                                    >
                                      <IconPin stroke={1.8} />
                                      {t.pinned ? "Unpin" : "Pin"}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className={item}
                                      onClick={() => {
                                        setRenameId(t.id)
                                        setName(t.title)
                                      }}
                                    >
                                      <IconPencil stroke={1.8} />
                                      Rename
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className={item}
                                      onClick={() => onShare(t.id)}
                                    >
                                      <IconShare stroke={1.8} />
                                      Share
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      className={item}
                                      onClick={() =>
                                        onUpdate(t.id, {
                                          archived: !t.archived,
                                        })
                                      }
                                    >
                                      <IconArchive stroke={1.8} />
                                      {t.archived ? "Unarchive" : "Archive"}
                                    </DropdownMenuItem>
                                  </DropdownMenuGroup>
                                  <DropdownMenuSeparator className="my-1" />
                                  <DropdownMenuItem
                                    className={item}
                                    onClick={() => onDelete(t.id)}
                                    variant="destructive"
                                  >
                                    <IconTrash stroke={1.8} />
                                    Delete
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            )}
                          </>
                        )}
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )
}
