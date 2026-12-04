import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { UserRoles } from "@/components/admin/user-roles"
import { auth } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import type { UserRole } from "@/lib/roles"

export default async function AdminUsersPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session) {
    redirect("/sign-in")
  }
  if (session.user.role !== "ADMIN") {
    redirect("/chat")
  }

  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  })

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        The sign-up is open to everybody, but only the employees and the
        administrators reach the platform. Grant the role to a member to let
        them in.
      </p>
      <UserRoles
        users={users.map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role as UserRole,
          createdAt: user.createdAt.toISOString(),
        }))}
      />
    </main>
  )
}
