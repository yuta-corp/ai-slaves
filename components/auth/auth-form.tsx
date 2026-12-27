"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { YutaLogo } from "@/components/brand/yuta-logo"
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
    router.replace("/chat")
    router.refresh()
  }

  return (
    <div className="flex w-full max-w-[400px] flex-col items-center gap-6">
      <Link
        className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        href="/"
      >
        <YutaLogo className="size-8 rounded-[10px] shadow-[0_1px_2px_rgb(20_23_27/0.12)]" />
        <span className="flex flex-col">
          <span className="font-display text-[17px]/5 font-semibold tracking-[-0.03em] text-foreground">
            AI Slaves
          </span>
          <span className="text-[11px]/4 text-muted-foreground">
            Yuta Corporation
          </span>
        </span>
      </Link>

      <Card className="w-full shadow-[0_12px_32px_-24px_rgb(20_23_27/0.22)]">
        <CardHeader>
          <CardTitle className="text-[19px]/6">
            {isSignUp ? "Create your account" : "Sign in"}
          </CardTitle>
          <CardDescription>
            {isSignUp
              ? "One account for the whole AI platform of Yuta Corporation."
              : "Welcome back to AI Slaves."}
          </CardDescription>
        </CardHeader>
        <form onSubmit={submit}>
          <CardContent>
            <FieldGroup className="gap-4">
              {isSignUp && (
                <Field>
                  <FieldLabel htmlFor="name">Name</FieldLabel>
                  <Input
                    autoComplete="name"
                    className="h-9 bg-card"
                    id="name"
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Ada Lovelace"
                    required
                    value={name}
                  />
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  autoComplete="email"
                  className="h-9 bg-card"
                  id="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@yuta-corp.mg"
                  required
                  type="email"
                  value={email}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  className="h-9 bg-card"
                  id="password"
                  minLength={8}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </Field>
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </CardContent>
          <CardFooter className="mt-5 flex-col items-stretch gap-3 border-t border-border/70 pt-5">
            <Button className="h-9 w-full" disabled={pending} type="submit">
              {pending
                ? "One moment..."
                : isSignUp
                  ? "Create the account"
                  : "Sign in"}
            </Button>
            <p className="text-center text-[13px] text-muted-foreground">
              {isSignUp ? "Already have an account? " : "No account yet? "}
              <Link
                className="font-medium text-foreground underline-offset-4 hover:underline"
                href={isSignUp ? "/sign-in" : "/sign-up"}
              >
                {isSignUp ? "Sign in" : "Create one"}
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>

      <p className="text-center text-[12px]/5 text-muted-foreground">
        {isSignUp ? "By creating the account, you accept the " : "See our "}
        <Link
          className="underline underline-offset-4 hover:text-foreground"
          href="/terms"
        >
          terms of use
        </Link>
        .
      </p>
    </div>
  )
}
