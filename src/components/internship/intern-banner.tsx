import { CheckCircle2, Hourglass, TimerOff, UserPlus } from "lucide-react"
import { Link } from "react-router"

import { Button } from "@/components/ui/button"
import { useClientSubmissions, useInternClients } from "@/lib/data"
import { useT } from "@/lib/i18n"
import {
  CLIENTS_REQUIRED,
  INTERN_DAYS,
  formatCountdown,
  internshipStatus,
  useNow,
} from "@/lib/internship"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"

/** Countdown strip shown on every page while the user is an intern. */
export function InternBanner() {
  const { profile, isIntern } = useAuth()
  const clients = useInternClients(isIntern)
  const submissions = useClientSubmissions({ enabled: isIntern })
  const now = useNow()
  const t = useT()

  const status = profile && isIntern ? internshipStatus(profile, clients.data ?? [], now, submissions.data ?? []) : null

  if (!status) return null

  const tone = status.expired
    ? "border-border bg-secondary/80"
    : status.qualified
      ? "border-emerald-600/25 bg-emerald-50"
      : "border-lumen/50 bg-lumen-soft"

  return (
    <div className={cn("border-b px-4 py-2.5 sm:px-6", tone)} role="status">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {status.expired ? (
          <>
            <TimerOff className="size-4 shrink-0 text-muted-foreground" />
            <p className="font-medium">
              {t(
                `სტაჟირების ${INTERN_DAYS} დღე დასრულდა — ადმინისტრატორი მიიღებს გადაწყვეტილებას.`,
                `Your ${INTERN_DAYS}-day internship has ended — an administrator will make a decision.`
              )}
            </p>
            <span className="text-muted-foreground">
              {t("მოყვანილი კლიენტები", "Clients brought in")}: {status.clientCount}
            </span>
          </>
        ) : (
          <>
            {status.qualified ? (
              <CheckCircle2 className="size-4 shrink-0 text-emerald-700" />
            ) : (
              <Hourglass className="size-4 shrink-0 text-lumen-strong" />
            )}
            <p className="font-medium">
              {t("სტაჟირება · დღე", "Internship · Day")} {status.day}/{INTERN_DAYS}
            </p>
            <p
              className="font-mono text-[0.85rem] font-semibold tabular-nums"
              aria-label={t("დარჩენილი დრო", "Time remaining")}
            >
              {formatCountdown(status.remainingMs)}
            </p>
            <span className={status.qualified ? "text-emerald-800" : "text-muted-foreground"}>
              {status.qualified
                ? t(
                    `პირობა შესრულებულია · კლიენტები: ${status.clientCount}`,
                    `Requirement met · Clients: ${status.clientCount}`
                  )
                : t(
                    `კლიენტები: ${status.clientCount}/${CLIENTS_REQUIRED}`,
                    `Clients: ${status.clientCount}/${CLIENTS_REQUIRED}`
                  )}
              {status.pendingCount
                ? t(` · ${status.pendingCount} ელოდება შემოწმებას`, ` · ${status.pendingCount} pending verification`)
                : null}
            </span>
            <Button asChild size="sm" variant={status.qualified ? "outline" : "default"} className="ml-auto h-7">
              <Link to="/clients">
                <UserPlus data-icon="inline-start" />
                {t("კლიენტის დამატება", "Add client")}
              </Link>
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
