"use client"

import { useState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { USER_ROLES, type UserRole } from "@/lib/roles"
import { cn } from "@/lib/utils"

export type AdminUser = {
  id: string
  name: string
  email: string
  role: UserRole
  createdAt: string
}

const ROLE_LABEL: Record<UserRole, string> = {
  PENDING: "Pending",
  EMPLOYEE: "Employee",
  ADMIN: "Admin",
}

function initials(name: string, email: string) {
  const source = name.trim() || email
  return source
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

export function UserRoles({
  users: initial,
  waiting,
}: {
  users: AdminUser[]
  waiting: number
}) {
  const [users, setUsers] = useState(initial)
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const setRole = async (id: string, role: UserRole) => {
    setPending(id)
    setError(null)
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, role }),
      })
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string
        } | null
        setError(payload?.error ?? "the role could not be changed")
        return
      }
      setUsers((prev) =>
        prev.map((user) => (user.id === id ? { ...user, role } : user))
      )
    } finally {
      setPending(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-[12.5px] text-muted-foreground">
        <span className="font-medium text-foreground">{users.length}</span>{" "}
        accounts
        {waiting > 0 && (
          <>
            <span className="text-border">·</span>
            <Badge
              className="h-5 border-transparent bg-[var(--warning-soft)] text-[var(--warning)]"
              variant="secondary"
            >
              {waiting} waiting
            </Badge>
          </>
        )}
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-3 md:hidden">
        {users.map((user) => (
          <Card key={user.id} size="sm">
            <CardContent className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-muted font-mono text-[11px] font-medium text-muted-foreground">
                    {initials(user.name, user.email)}
                  </span>
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[13px]/5 font-medium">
                      {user.name}
                    </span>
                    <span className="truncate text-[12px]/4 text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                </div>
                <Badge
                  className={cn(
                    "shrink-0",
                    user.role === "ADMIN" &&
                      "border-transparent bg-foreground text-background",
                    user.role === "EMPLOYEE" &&
                      "border-transparent bg-[var(--success-soft)] text-[var(--success)]",
                    user.role === "PENDING" && "text-muted-foreground"
                  )}
                  variant={user.role === "PENDING" ? "outline" : "secondary"}
                >
                  {ROLE_LABEL[user.role]}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {USER_ROLES.map((role) => (
                  <Button
                    className="h-7 px-2 text-[12px]"
                    disabled={pending === user.id || user.role === role}
                    key={role}
                    onClick={() => void setRole(user.id, role)}
                    size="sm"
                    variant={user.role === role ? "secondary" : "outline"}
                  >
                    {ROLE_LABEL[role]}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <Card className="hidden overflow-hidden py-0 md:block">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="h-10 pl-4 text-[11.5px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                  Member
                </TableHead>
                <TableHead className="text-[11.5px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                  Role
                </TableHead>
                <TableHead className="pr-4 text-right text-[11.5px] font-semibold tracking-[0.05em] text-muted-foreground uppercase">
                  Grant
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="py-3 pl-4">
                    <div className="flex items-center gap-3">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-muted font-mono text-[11px] font-medium text-muted-foreground">
                        {initials(user.name, user.email)}
                      </span>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-[13px]/5 font-medium">
                          {user.name}
                        </span>
                        <span className="truncate text-[12px]/4 text-muted-foreground">
                          {user.email}
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-3">
                    <Badge
                      className={cn(
                        user.role === "ADMIN" &&
                          "border-transparent bg-foreground text-background",
                        user.role === "EMPLOYEE" &&
                          "border-transparent bg-[var(--success-soft)] text-[var(--success)]",
                        user.role === "PENDING" && "text-muted-foreground"
                      )}
                      variant={
                        user.role === "PENDING" ? "outline" : "secondary"
                      }
                    >
                      {ROLE_LABEL[user.role]}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-3 pr-4">
                    <div className="flex justify-end gap-1.5">
                      {USER_ROLES.map((role) => (
                        <Button
                          className="h-7 px-2.5 text-[12px]"
                          disabled={pending === user.id || user.role === role}
                          key={role}
                          onClick={() => void setRole(user.id, role)}
                          size="sm"
                          variant={user.role === role ? "secondary" : "outline"}
                        >
                          {ROLE_LABEL[role]}
                        </Button>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
