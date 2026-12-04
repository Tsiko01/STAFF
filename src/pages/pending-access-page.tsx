import { useEffect } from "react"
import { Hourglass, LogOut, RotateCw } from "lucide-react"

import { LumenLogo } from "@/components/brand/lumen-logo"
import { LanguageToggle } from "@/components/i18n/language-toggle"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Button } from "@/components/ui/button"
import { useT } from "@/lib/i18n"
import { useAuth } from "@/providers/auth-provider"

export function PendingAccessPage() {
  const { profile, signOut, refetchProfile } = useAuth()
  const t = useT()

  // Check periodically so the page opens up as soon as an admin approves.
  useEffect(() => {
    const interval = window.setInterval(() => void refetchProfile(), 30_000)
    return () => window.clearInterval(interval)
  }, [refetchProfile])

  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-background px-6">
      <div className="lumen-glow absolute inset-0" aria-hidden="true" />
      <LanguageToggle className="absolute top-4 right-4 z-10" />
      <div className="relative w-full max-w-md text-center">
        <LumenLogo className="mb-10 justify-center" />
        <div className="rounded-3xl border bg-card p-8 shadow-sm">
          <div className="mx-auto mb-5 flex size-12 items-center justify-center rounded-2xl bg-lumen-soft text-lumen-strong ring-1 ring-lumen/30">
            <Hourglass className="size-5" />
          </div>
          <h1 className="font-display text-3xl tracking-tight">
            {t("ელოდება დადასტურებას", "Waiting for approval")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {t(
              "თქვენი ანგარიში შეიქმნა. LUMEN-ის პლატფორმაზე შესასვლელად ის ადმინისტრატორმა უნდა დაადასტუროს. ეს გვერდი ავტომატურად განახლდება.",
              "Your account has been created. An administrator needs to approve it before you can use the LUMEN platform. This page will update automatically."
            )}
          </p>

          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-secondary/70 p-3 text-left">
            <UserAvatar profile={profile} className="size-9" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{profile?.full_name || t("ახალი წევრი", "New member")}</p>
              <p className="truncate text-xs text-muted-foreground">{profile?.email}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="flex-1" onClick={() => void refetchProfile()}>
              <RotateCw data-icon="inline-start" />
              {t("ხელახლა შემოწმება", "Check again")}
            </Button>
            <Button variant="ghost" className="flex-1" onClick={() => void signOut()}>
              <LogOut data-icon="inline-start" />
              {t("სხვა ანგარიშით შესვლა", "Use another account")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
