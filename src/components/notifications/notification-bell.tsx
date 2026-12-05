import { useCallback, useEffect } from "react"
import { Bell, BellRing, CheckCheck, CheckCircle2, GraduationCap, Hourglass, PartyPopper, TimerOff, UserPlus, XCircle } from "lucide-react"
import { useNavigate } from "react-router"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useMarkNotificationsRead, useNotifications } from "@/lib/data"
import { formatDate } from "@/lib/format"
import { tr, useLang, useT } from "@/lib/i18n"
import { localizeNotification } from "@/lib/localize"
import { supabase } from "@/lib/supabase"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"
import type { AppNotification, NotificationKind } from "@/types/database"

const KIND_ICON: Record<NotificationKind, typeof Bell> = {
  intern_reminder: Hourglass,
  intern_expired: TimerOff,
  intern_decision_needed: GraduationCap,
  intern_kept: PartyPopper,
  client_submitted: UserPlus,
  client_approved: CheckCircle2,
  client_rejected: XCircle,
}

const TOASTED_KEY = "lumen.toastedNotifications"
const AUTOMATION_INTERVAL_MS = 15 * 60 * 1000
const TOAST_MAX_AGE_MS = 24 * 60 * 60 * 1000

/**
 * The database sends reminders on a schedule (pg_cron). Interns and admins also
 * trigger the same idempotent job when the app opens, so nothing is missed if
 * the schedule is delayed or not enabled.
 */
function useInternAutomation(enabled: boolean, userId: string | undefined) {
  useEffect(() => {
    if (!enabled || !userId) return
    const run = () => {
      void supabase.rpc("run_intern_automation").then(({ error }) => {
        // Missing migration or no permission: the scheduled job still covers it.
        if (error) console.warn("run_intern_automation:", error.message)
      })
    }
    run()
    const id = window.setInterval(run, AUTOMATION_INTERVAL_MS)
    return () => window.clearInterval(id)
  }, [enabled, userId])
}

/** Pops up each new unread notification once (per browser). */
function useNotificationToasts(items: AppNotification[] | undefined, open: (n: AppNotification) => void) {
  const lang = useLang()
  useEffect(() => {
    if (!items?.length) return
    let seen: string[] = []
    try {
      seen = JSON.parse(localStorage.getItem(TOASTED_KEY) ?? "[]")
    } catch {
      seen = []
    }
    const fresh = items.filter(
      (n) =>
        !n.read_at &&
        !seen.includes(n.id) &&
        Date.now() - new Date(n.created_at).getTime() < TOAST_MAX_AGE_MS
    )
    if (!fresh.length) return
    for (const n of fresh.slice(0, 3)) {
      const show =
        n.kind === "intern_kept" || n.kind === "client_approved"
          ? toast.success
          : n.kind === "client_rejected"
            ? toast.error
            : n.kind === "client_submitted"
              ? toast.info
              : toast.warning
      const text = localizeNotification(n, lang)
      show(text.title, {
        description: text.body,
        duration: 20_000,
        action: n.link ? { label: tr("ნახვა", "View"), onClick: () => open(n) } : undefined,
      })
    }
    try {
      localStorage.setItem(TOASTED_KEY, JSON.stringify([...fresh.map((n) => n.id), ...seen].slice(0, 100)))
    } catch {
      // Storage blocked: toasts may repeat on reload, the bell still works.
    }
    // A language switch re-runs this, but already-shown notifications are in `seen`.
  }, [items, open, lang])
}

export function NotificationBell() {
  const navigate = useNavigate()
  const { profile, isAdmin, isIntern } = useAuth()
  const t = useT()
  const lang = useLang()
  const notifications = useNotifications(profile?.id)
  const markRead = useMarkNotificationsRead(profile?.id)

  useInternAutomation(isAdmin || isIntern, profile?.id)

  const items = notifications.data ?? []
  const unread = items.filter((n) => !n.read_at).length

  const { mutate: markReadMutate } = markRead
  const open = useCallback(
    (n: AppNotification) => {
      if (!n.read_at) markReadMutate([n.id])
      if (n.link) navigate(n.link)
    },
    [markReadMutate, navigate]
  )
  useNotificationToasts(notifications.data, open)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            unread
              ? t(`შეტყობინებები: ${unread} წაუკითხავი`, `Notifications: ${unread} unread`)
              : t("შეტყობინებები", "Notifications")
          }
        >
          {unread ? <BellRing /> : <Bell />}
          {unread ? (
            <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-lumen-strong px-1 text-[0.625rem] leading-4 font-semibold text-white tabular-nums ring-2 ring-background">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <DropdownMenuLabel className="p-0 text-sm font-semibold text-foreground">
            {t("შეტყობინებები", "Notifications")}
          </DropdownMenuLabel>
          {unread ? (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => markRead.mutate(undefined)}
              disabled={markRead.isPending}
            >
              <CheckCheck data-icon="inline-start" />
              {t("ყველას წაკითხვა", "Mark all as read")}
            </Button>
          ) : null}
        </div>
        <DropdownMenuSeparator className="m-0" />
        {notifications.isPending ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t("იტვირთება…", "Loading…")}</p>
        ) : notifications.error ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {t("შეტყობინებების ჩატვირთვა ვერ მოხერხდა.", "Couldn't load notifications.")}
          </p>
        ) : !items.length ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {t("შეტყობინებები არ გაქვთ.", "You have no notifications.")}
          </p>
        ) : (
          <div className="max-h-[22rem] overflow-y-auto p-1">
            {items.map((n) => {
              const Icon = KIND_ICON[n.kind] ?? Bell
              const text = localizeNotification(n, lang)
              return (
                <DropdownMenuItem
                  key={n.id}
                  onSelect={() => open(n)}
                  className={cn("items-start gap-3 rounded-lg px-2.5 py-2.5", !n.read_at && "bg-lumen-soft/60")}
                >
                  <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className={cn("text-sm leading-snug", !n.read_at && "font-semibold")}>{text.title}</p>
                    {text.body ? <p className="text-xs leading-relaxed text-muted-foreground">{text.body}</p> : null}
                    <p className="text-[0.7rem] text-muted-foreground">{formatDate(n.created_at, { withTime: true })}</p>
                  </div>
                  {!n.read_at ? (
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-lumen-strong" aria-label={t("წაუკითხავი", "Unread")} />
                  ) : null}
                </DropdownMenuItem>
              )
            })}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
