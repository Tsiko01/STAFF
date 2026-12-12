import { BadgeCheck, Building2, ChartNoAxesCombined, GraduationCap, Mail, Megaphone, MessagesSquare, ShieldCheck, Users, Wallet } from "lucide-react"
import { NavLink, Outlet } from "react-router"

import { useEmployeePerformance } from "@/lib/data"
import { useT, type Text } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const ADMIN_TABS: { to: string; label: Text; icon: typeof Wallet }[] = [
  { to: "/admin/verification", label: ["კლიენტების დადასტურება", "Client verification"], icon: BadgeCheck },
  { to: "/admin/templates", label: ["შაბლონები", "Templates"], icon: MessagesSquare },
  { to: "/admin/pricing", label: ["ფასები", "Pricing"], icon: Wallet },
  { to: "/admin/staff", label: ["თანამშრომლები და როლები", "Staff & roles"], icon: Users },
  { to: "/admin/interns", label: ["სტაჟიორები", "Interns"], icon: GraduationCap },
  { to: "/admin/company", label: ["კომპანიის ინფორმაცია", "Company info"], icon: Building2 },
  { to: "/admin/analytics", label: ["ანალიტიკა", "Analytics"], icon: ChartNoAxesCombined },
  { to: "/admin/emails", label: ["ელფოსტა", "Emails"], icon: Mail },
  { to: "/admin/ads", label: ["რეკლამები", "Ads"], icon: Megaphone },
]

export function AdminLayout() {
  const t = useT()
  const performance = useEmployeePerformance()
  const pending = (performance.data ?? []).reduce((sum, row) => sum + row.pending, 0)
  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-6">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-lumen shadow-sm">
            <ShieldCheck className="size-5" />
          </span>
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-[0.18em] text-lumen-strong uppercase">
              {t("მხოლოდ ადმინისტრატორებისთვის", "Administrators only")}
            </p>
            <h1 className="font-display text-4xl leading-none tracking-tight sm:text-[2.75rem]">
              {t("ადმინ-პანელი", "Admin panel")}
            </h1>
            <p className="pt-1 text-[0.95rem] text-muted-foreground">
              {t(
                "მართეთ, რას ხედავს LUMEN-ის გუნდი. ცვლილებები ყველასთვის მაშინვე ჩანს.",
                "Manage what the LUMEN team sees. Changes are visible to everyone right away."
              )}
            </p>
          </div>
        </div>

        <nav
          aria-label={t("ადმინ-პანელის განყოფილებები", "Admin panel sections")}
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
                {t(...label)}
                {to === "/admin/verification" && pending > 0 ? (
                  <span
                    className="min-w-5 rounded-full bg-amber-500 px-1.5 text-center text-[0.68rem] leading-5 font-semibold text-white tabular-nums"
                    aria-label={t(`${pending} ელოდება შემოწმებას`, `${pending} pending`)}
                  >
                    {pending > 99 ? "99+" : pending}
                  </span>
                ) : null}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <Outlet />
    </div>
  )
}
