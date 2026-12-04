import { createAuthClient } from "better-auth/react"
import { inferAdditionalFields } from "better-auth/client/plugins"

import type { auth } from "@/lib/auth"

// The client talks to the auth routes mounted on the same origin. The plugin
// carries the role of the user, an additional field of the server.
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<typeof auth>()],
})
