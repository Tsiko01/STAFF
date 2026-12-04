import { useEffect, useState } from "react"
import { AlertTriangle } from "lucide-react"
import { Link, useNavigate } from "react-router"

import { FullScreenLoader } from "@/components/common/full-screen-loader"
import { LanguageToggle } from "@/components/i18n/language-toggle"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n"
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
  const t = useT()
  const [error] = useState<string | null>(() => readOAuthError())
  // The timeout message is chosen at render time so it follows the language toggle.
  const [linkExpired, setLinkExpired] = useState(false)

  useEffect(() => {
    if (session) navigate(consumeReturnTo(), { replace: true })
  }, [session, navigate])

  useEffect(() => {
    if (initializing || session || error || linkExpired) return
    // Give the code exchange a moment; if nothing arrives, the link was stale.
    const timer = window.setTimeout(() => setLinkExpired(true), 8000)
    return () => window.clearTimeout(timer)
  }, [initializing, session, error, linkExpired])

  const message =
    (error && t("Google-ით შესვლა ვერ მოხერხდა. სცადეთ თავიდან.", error)) ??
    (linkExpired
      ? t(
          "შესვლის ბმულს ვადა გაუვიდა ან უკვე გამოყენებულია. სცადეთ თავიდან.",
          "This sign-in link has expired or was already used. Please try again."
        )
      : null)

  if (!message) return <FullScreenLoader label={t("მიმდინარეობს შესვლა…", "Signing you in…")} />

  return (
    <div className="relative flex min-h-svh items-center justify-center bg-background px-6">
      <LanguageToggle className="absolute top-4 right-4" />
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <h1 className="font-display text-3xl">{t("შესვლა ვერ დასრულდა", "Sign-in didn't finish")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{message}</p>
        <Button asChild className="mt-6">
          <Link to="/login" replace>
            {t("შესვლის გვერდზე დაბრუნება", "Back to sign-in")}
          </Link>
        </Button>
      </div>
    </div>
  )
}
