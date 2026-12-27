import { AuthForm } from "@/components/auth/auth-form"

export default function SignUpPage() {
  return (
    <main
      className="flex min-h-svh items-center justify-center bg-background px-4 py-10"
      style={{
        backgroundImage:
          "radial-gradient(70% 55% at 50% 0%, var(--secondary) 0%, transparent 70%)",
      }}
    >
      <AuthForm mode="sign-up" />
    </main>
  )
}
