import { createAuthClient } from "better-auth/react"

// The client talks to the auth routes mounted on the same origin.
export const authClient = createAuthClient()
