import { Suspense } from "react"
import { Outlet, useLocation } from "react-router"

import { LanguageToggle } from "@/components/i18n/language-toggle"
import { InternBanner } from "@/components/internship/intern-banner"
import { PitchUpAd, PitchUpPopup } from "@/components/promo/pitchup-ad"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { ThemeToggle } from "@/components/theme/theme-toggle"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { PAGE_TITLES } from "@/components/layout/nav-items"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { useRealtimeSync } from "@/hooks/use-realtime-sync"
import { useT } from "@/lib/i18n"
import { useAuth } from "@/providers/auth-provider"

function readSidebarCookie() {
  const match = document.cookie.match(/(?:^|; )sidebar_state=(true|false)/)
  return match ? match[1] === "true" : true
}

export function AppLayout() {
  const { pathname } = useLocation()
  const { profile } = useAuth()
  const t = useT()
  useRealtimeSync(profile?.id)

  const section = `/${pathname.split("/")[1] ?? ""}`
  const title = PAGE_TITLES[section] ? t(...PAGE_TITLES[section]) : "LUMEN"

  return (
    <SidebarProvider defaultOpen={readSidebarCookie()}>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <SidebarTrigger className="-ml-1.5" />
          <Separator orientation="vertical" className="h-5!" />
          <span className="truncate text-sm font-medium text-muted-foreground">{title}</span>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <LanguageToggle />
            <NotificationBell />
            <UserAvatar profile={profile} className="size-8 md:hidden" />
          </div>
        </header>
        <InternBanner />
        <div data-reveal-root className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          {/* Keep the sidebar and header on screen while a page's code loads. */}
          <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
            <Outlet />
          </Suspense>
          <PitchUpAd />
          <PitchUpPopup />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
