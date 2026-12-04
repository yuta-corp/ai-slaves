"use client"

import { useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { USER_ROLES, type UserRole } from "@/lib/roles"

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

export function UserRoles({ users: initial }: { users: AdminUser[] }) {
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
    <div className="mt-8 flex flex-col gap-3">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Member</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="text-right">Grant</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id}>
              <TableCell>
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium">{user.name}</span>
                  <span className="text-muted-foreground">{user.email}</span>
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  variant={user.role === "PENDING" ? "outline" : "secondary"}
                >
                  {ROLE_LABEL[user.role]}
                </Badge>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1.5">
                  {USER_ROLES.map((role) => (
                    <Button
                      disabled={pending === user.id || user.role === role}
                      key={role}
                      onClick={() => void setRole(user.id, role)}
                      size="xs"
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
    </div>
  )
}
