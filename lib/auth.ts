import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { nextCookies } from "better-auth/next-js"

import { prisma } from "@/lib/prisma"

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
  user: { modelName: "User" },
  session: { modelName: "Session" },
  account: { modelName: "Account" },
  verification: { modelName: "Verification" },
  // nextCookies() must stay last: it forwards the cookies set by the
  // server actions to the response.
  plugins: [nextCookies()],
})
