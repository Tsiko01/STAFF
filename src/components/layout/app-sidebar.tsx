import { GraduationCap, LogOut, ShieldCheck, UserPlus, UserRound } from "lucide-react"
import { NavLink, useLocation } from "react-router"

import { LumenLogo, LumenMark } from "@/components/brand/lumen-logo"
import { UserAvatar } from "@/components/layout/user-avatar"
import { WORKSPACE_NAV, type NavItem } from "@/components/layout/nav-items"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"

function isActivePath(pathname: string, item: Pick<NavItem, "to" | "end">) {
  return item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`)
}

const itemClass =
  "h-9 rounded-lg text-sidebar-foreground/80 data-[active=true]:bg-sidebar-accent data-[active=true]:font-semibold data-[active=true]:text-sidebar-accent-foreground data-[active=true]:shadow-[0_1px_2px_oklch(0.2_0.02_262/8%),0_0_0_1px_var(--sidebar-border)] [&>svg]:text-muted-foreground data-[active=true]:[&>svg]:text-lumen-strong"

export function AppSidebar() {
  const { pathname } = useLocation()
  const { profile, isAdmin, isIntern, signOut } = useAuth()
  const { isMobile, setOpenMobile } = useSidebar()
  const t = useT()

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false)
  }

  const renderItem = (item: NavItem) => {
    const active = isActivePath(pathname, item)
    const title = t(...item.title)
    return (
      <SidebarMenuItem key={item.to}>
        <SidebarMenuButton asChild isActive={active} tooltip={title} className={itemClass}>
          <NavLink to={item.to} end={item.end} onClick={closeOnMobile}>
            <item.icon />
            <span>{title}</span>
          </NavLink>
        </SidebarMenuButton>
        {item.badge ? (
          <SidebarMenuBadge className="top-2 rounded-full bg-lumen-soft px-1.5 text-[0.62rem] font-semibold tracking-wide text-lumen-strong uppercase ring-1 ring-lumen/30">
            {t(...item.badge)}
          </SidebarMenuBadge>
        ) : null}
      </SidebarMenuItem>
    )
  }

  const adminActive = isActivePath(pathname, { to: "/admin" })

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 pt-4 pb-2">
        <NavLink
          to="/"
          onClick={closeOnMobile}
          className="flex items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
          aria-label={t("LUMEN — მთავარი", "LUMEN — Home")}
        >
          <LumenLogo
            subtitle={t("თანამშრომლების პლატფორმა", "Staff platform")}
            className="group-data-[collapsible=icon]:hidden"
          />
          <LumenMark className="hidden group-data-[collapsible=icon]:block" />
        </NavLink>
      </SidebarHeader>

      <SidebarContent className="px-1">
        <SidebarGroup>
          <SidebarGroupLabel>{t("სამუშაო სივრცე", "Workspace")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {isIntern
                ? renderItem({ title: ["ჩემი სტაჟირება", "My internship"], to: "/internship", icon: GraduationCap })
                : null}
              {!isAdmin
                ? renderItem({ title: ["კლიენტის რეგისტრაცია", "Register a client"], to: "/clients", icon: UserPlus })
                : null}
              {WORKSPACE_NAV.map(renderItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {isAdmin ? (
          <SidebarGroup>
            <SidebarGroupLabel>{t("ადმინისტრირება", "Administration")}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={adminActive}
                    tooltip={t("ადმინ-პანელი", "Admin panel")}
                    className={cn(
                      itemClass,
                      "border border-dashed border-lumen/50 bg-lumen-soft/60 text-lumen-strong hover:bg-lumen-soft data-[active=true]:border-solid group-data-[collapsible=icon]:border-0"
                    )}
                  >
                    <NavLink to="/admin" onClick={closeOnMobile}>
                      <ShieldCheck className="text-lumen-strong!" />
                      <span>{t("ადმინ-პანელი", "Admin panel")}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}

        <SidebarGroup className="mt-auto">
          <SidebarGroupLabel>{t("ანგარიში", "Account")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {renderItem({ title: ["პროფილი და პარამეტრები", "Profile & settings"], to: "/profile", icon: UserRound })}
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={t("გასვლა", "Sign out")}
                  className={cn(itemClass, "hover:text-destructive [&>svg]:hover:text-destructive")}
                  onClick={() => void signOut()}
                >
                  <LogOut />
                  <span>{t("გასვლა", "Sign out")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-3 group-data-[collapsible=icon]:p-2">
        <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
          <UserAvatar profile={profile} className="size-9" />
          <div className="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold">
              {profile?.full_name || t("LUMEN-ის წევრი", "LUMEN member")}
            </span>
            <span className="truncate text-xs text-muted-foreground">{profile?.email}</span>
          </div>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
