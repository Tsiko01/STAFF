import { Building2, MessagesSquare, ShieldCheck, Users, Wallet } from "lucide-react"
import { NavLink, Outlet } from "react-router"

import { cn } from "@/lib/utils"

const ADMIN_TABS = [
  { to: "/admin/templates", label: "Templates", icon: MessagesSquare },
  { to: "/admin/pricing", label: "Pricing", icon: Wallet },
  { to: "/admin/staff", label: "Staff & roles", icon: Users },
  { to: "/admin/company", label: "Company info", icon: Building2 },
]

export function AdminLayout() {
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-6">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-lumen shadow-sm">
            <ShieldCheck className="size-5" />
          </span>
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-[0.18em] text-lumen-strong uppercase">
              Administrators only
            </p>
            <h1 className="font-display text-4xl leading-none tracking-tight sm:text-[2.75rem]">
              Admin Panel
            </h1>
            <p className="pt-1 text-[0.95rem] text-muted-foreground">
              Manage what the LUMEN team sees. Changes go live for everyone right away.
            </p>
          </div>
        </div>

        <nav
          aria-label="Admin sections"
          className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
          <div className="inline-flex w-max gap-1 rounded-xl bg-secondary p-1">
            {ADMIN_TABS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    isActive && "bg-card text-foreground shadow-sm ring-1 ring-border"
                  )
                }
              >
                <Icon className="size-4" />
                {label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <Outlet />
    </div>
  )
}
