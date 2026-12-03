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
      ? "თქვენი ანგარიში არსებობს, მაგრამ LUMEN-ის პროფილი ჯერ არ შექმნილა. თუ ეს განმეორდება, სთხოვეთ ადმინისტრატორს მონაცემთა ბაზის პარამეტრების შემოწმება."
      : errorMessage(error)

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-6">
      <div className="w-full max-w-md text-center">
        <LumenLogo className="mb-10 justify-center" />
        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="font-display text-3xl">სამუშაო სივრცის გახსნა ვერ მოხერხდა</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={onRetry}>
            <RotateCw data-icon="inline-start" />
            თავიდან ცდა
          </Button>
          <Button variant="outline" onClick={() => void signOut()}>
            <LogOut data-icon="inline-start" />
            გასვლა
          </Button>
        </div>
      </div>
    </div>
  )
}
