import { useEffect } from "react"
import { CheckCircle2, Hourglass, TimerOff, UserPlus } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { useInternClients } from "@/lib/data"
import { tr, useT } from "@/lib/i18n"
import {
  CLIENTS_REQUIRED,
  INTERN_DAYS,
  formatCountdown,
  internshipStatus,
  splitDuration,
  useNow,
} from "@/lib/internship"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"

const REMINDER_KEY = "lumen.internReminder"

function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}

/**
 * Once per calendar day (and again if the app stays open past midnight), remind
 * an intern who hasn't brought in a client yet.
 */
function useDailyReminder(userId: string | undefined, due: boolean, day: number, remainingMs: number) {
  const today = todayKey()
  useEffect(() => {
    if (!userId || !due) return
    const key = `${REMINDER_KEY}.${userId}`
    try {
      if (localStorage.getItem(key) === today) return
      localStorage.setItem(key, today)
    } catch {
      // Storage blocked: the reminder simply shows on every visit.
    }
    const { days } = splitDuration(remainingMs)
    toast.warning(
      tr(
        `დღე ${day}/${INTERN_DAYS}: კლიენტი ჯერ არ მოგიყვანიათ`,
        `Day ${day}/${INTERN_DAYS}: you haven't brought in a client yet`
      ),
      {
        description: tr(
          `სტაჟირების გასაგრძელებლად ${INTERN_DAYS} დღეში სულ მცირე ${CLIENTS_REQUIRED} კლიენტი უნდა მოიყვანოთ. დარჩენილია ${days > 0 ? `${days} დღე` : "1 დღეზე ნაკლები"}.`,
          `To continue your internship, bring in at least ${CLIENTS_REQUIRED} client within ${INTERN_DAYS} days. ${days > 0 ? `${days} ${days === 1 ? "day" : "days"}` : "Less than 1 day"} left.`
        ),
        duration: 20_000,
      }
    )
    // remainingMs changes every second; only the day matters here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, due, day, today])
}

/** Countdown strip shown on every page while the user is an intern. */
export function InternBanner() {
  const { profile, isIntern } = useAuth()
  const clients = useInternClients(isIntern)
  const now = useNow()
  const t = useT()

  const status = profile && isIntern ? internshipStatus(profile, clients.data ?? [], now) : null
  useDailyReminder(
    profile?.id,
    Boolean(status && !status.expired && !status.qualified && clients.isSuccess),
    status?.day ?? 0,
    status?.remainingMs ?? 0
  )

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
            </span>
            <Button asChild size="sm" variant={status.qualified ? "outline" : "default"} className="ml-auto h-7">
              <Link to="/internship">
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
