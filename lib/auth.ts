import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { nextCookies } from "better-auth/next-js"

import { prisma } from "@/lib/prisma"
import type { UserRole } from "@/lib/roles"

// The emails that become administrators when they sign up.
function adminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

// The sign-up is open to everybody, but the access is reserved: a new account
// waits for an administrator. When no administrator email is configured, the
// first account opens the platform.
async function roleForSignUp(email: string): Promise<UserRole> {
  const admins = adminEmails()
  if (admins.includes(email.toLowerCase())) {
    return "ADMIN"
  }
  // A configured administrator owns the role: nobody else opens the platform.
  if (admins.length > 0) {
    return "PENDING"
  }
  const existing = await prisma.user.count({ where: { role: "ADMIN" } })
  return existing === 0 ? "ADMIN" : "PENDING"
}

// The users live in our own database: the sessions, the accounts and the
// conversations all share the same `User` row, so there is nothing to
// synchronize with an external service.
export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  // The deployments live on several hosts (production, previews, local): the
  // base URL follows the request instead of being pinned.
  baseURL: {
    allowedHosts: ["ai-slaves*.vercel.app", "localhost", "localhost:*"],
    fallback: "http://localhost:3000",
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  user: {
    modelName: "User",
    // The role is granted by the server, never by the client.
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "PENDING",
        input: false,
      },
    },
    // A member can delete their own account: the sessions and the
    // conversations go with it.
    deleteUser: { enabled: true },
  },
  session: { modelName: "Session" },
  account: { modelName: "Account" },
  verification: { modelName: "Verification" },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => ({
          data: { ...user, role: await roleForSignUp(String(user.email)) },
        }),
      },
    },
  },
  // nextCookies() must stay last: it forwards the cookies set by the
  // server-side authentication calls to the Next.js response.
  plugins: [nextCookies()],
})
