import { Outlet, useLocation } from "react-router"

import { InternBanner } from "@/components/internship/intern-banner"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { PAGE_TITLES } from "@/components/layout/nav-items"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { useRealtimeSync } from "@/hooks/use-realtime-sync"
import { useAuth } from "@/providers/auth-provider"

function readSidebarCookie() {
  const match = document.cookie.match(/(?:^|; )sidebar_state=(true|false)/)
  return match ? match[1] === "true" : true
}

export function AppLayout() {
  const { pathname } = useLocation()
  const { profile } = useAuth()
  useRealtimeSync(profile?.id)

  const section = `/${pathname.split("/")[1] ?? ""}`
  const title = PAGE_TITLES[section] ?? "LUMEN"

  return (
    <SidebarProvider defaultOpen={readSidebarCookie()}>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <SidebarTrigger className="-ml-1.5" />
          <Separator orientation="vertical" className="h-5!" />
          <span className="truncate text-sm font-medium text-muted-foreground">{title}</span>
          <div className="ml-auto md:hidden">
            <UserAvatar profile={profile} className="size-8" />
          </div>
        </header>
        <InternBanner />
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
