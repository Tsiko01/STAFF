import { AlertTriangle, LogOut, RotateCw } from "lucide-react"

import { LumenLogo } from "@/components/brand/lumen-logo"
import { Button } from "@/components/ui/button"
import { errorMessage } from "@/lib/format"
import { useAuth } from "@/providers/auth-provider"

export function AccessProblemPage({
  kind,
  error,
  onRetry,
}: {
  kind: "error" | "missing-profile"
  error?: unknown
  onRetry: () => void
}) {
  const { signOut } = useAuth()
  const message =
    kind === "missing-profile"
      ? "Your account exists but has no LUMEN profile yet. If this keeps happening, ask an administrator to check the database setup."
      : errorMessage(error)

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-6">
      <div className="w-full max-w-md text-center">
        <LumenLogo className="mb-10 justify-center" />
        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="font-display text-3xl">We couldn't open your workspace</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={onRetry}>
            <RotateCw data-icon="inline-start" />
            Try again
          </Button>
          <Button variant="outline" onClick={() => void signOut()}>
            <LogOut data-icon="inline-start" />
            Sign out
          </Button>
        </div>
      </div>
    </div>
  )
}
