"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient } from "@/lib/auth-client"

type AuthFormProps = {
  mode: "sign-in" | "sign-up"
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const isSignUp = mode === "sign-up"

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setPending(true)
    setError(null)
    const result = isSignUp
      ? await authClient.signUp.email({ email, password, name })
      : await authClient.signIn.email({ email, password })
    setPending(false)
    if (result.error) {
      setError(result.error.message ?? "The request failed, try again.")
      return
    }
    router.push("/chat")
    router.refresh()
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-lg">
          {isSignUp ? "Create your account" : "Sign in"}
        </CardTitle>
        <CardDescription>
          {isSignUp
            ? "One account for the whole AI platform of Yuta Corporation."
            : "Welcome back to AI Slaves."}
        </CardDescription>
      </CardHeader>
      <form onSubmit={submit}>
        <CardContent className="grid gap-3">
          {isSignUp && (
            <div className="grid gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input
                autoComplete="name"
                id="name"
                onChange={(event) => setName(event.target.value)}
                placeholder="Ada Lovelace"
                required
                value={name}
              />
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              autoComplete="email"
              id="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@yuta-corp.mg"
              required
              type="email"
              value={email}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              autoComplete={isSignUp ? "new-password" : "current-password"}
              id="password"
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </div>
          {error && (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
        </CardContent>
        <CardFooter className="mt-4 flex-col gap-3">
          <Button className="h-9 w-full" disabled={pending} type="submit">
            {pending
              ? "One moment..."
              : isSignUp
                ? "Create the account"
                : "Sign in"}
          </Button>
          <p className="text-sm text-muted-foreground">
            {isSignUp ? "Already have an account? " : "No account yet? "}
            <Link
              className="text-primary underline-offset-4 hover:underline"
              href={isSignUp ? "/sign-in" : "/sign-up"}
            >
              {isSignUp ? "Sign in" : "Create one"}
            </Link>
          </p>
          <p className="text-center text-xs text-muted-foreground">
            {isSignUp ? "By creating the account, you accept the " : "See our "}
            <Link className="underline-offset-4 hover:underline" href="/terms">
              terms of use
            </Link>
            .
          </p>
        </CardFooter>
      </form>
    </Card>
  )
}
