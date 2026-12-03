import { useEffect, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { Link, useNavigate } from "react-router"

import { FullScreenLoader } from "@/components/common/full-screen-loader"
import { Button } from "@/components/ui/button"
import { consumeReturnTo } from "@/lib/session"
import { useAuth } from "@/providers/auth-provider"

function readOAuthError() {
  const params = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""))
  return (
    params.get("error_description") ??
    hash.get("error_description") ??
    params.get("error") ??
    hash.get("error")
  )
}

export function AuthCallbackPage() {
  const navigate = useNavigate()
  const { session, initializing } = useAuth()
  const [error, setError] = useState<string | null>(() => readOAuthError())

  useEffect(() => {
    if (session) navigate(consumeReturnTo(), { replace: true })
  }, [session, navigate])

  useEffect(() => {
    if (initializing || session || error) return
    // Give the code exchange a moment; if nothing arrives, the link was stale.
    const timer = window.setTimeout(
      () => setError("შესვლის ბმულს ვადა გაუვიდა ან უკვე გამოყენებულია. სცადეთ თავიდან."),
      8000
    )
    return () => window.clearTimeout(timer)
  }, [initializing, session, error])

  if (!error) return <FullScreenLoader label="მიმდინარეობს შესვლა…" />

  return (
    <div className="flex min-h-svh items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="font-display text-3xl">შესვლა ვერ დასრულდა</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        <Button asChild className="mt-6">
          <Link to="/login" replace>
            შესვლის გვერდზე დაბრუნება
          </Link>
        </Button>
      </div>
    </div>
  )
}
