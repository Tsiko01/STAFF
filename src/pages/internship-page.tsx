import { CheckCircle2, Clock3, TimerOff, Users } from "lucide-react"
import { Navigate } from "react-router"

import { SubmissionList } from "@/components/clients/submission-list"
import { SubmitClientForm } from "@/components/clients/submit-client-form"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Skeleton } from "@/components/ui/skeleton"
import { useClientSubmissions, useInternClients } from "@/lib/data"
import { formatDate } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { CLIENTS_REQUIRED, INTERN_DAYS, internshipStatus, splitDuration, useNow } from "@/lib/internship"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"

function CountdownBlock({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center rounded-2xl border bg-card px-2 py-4 sm:py-5">
      <span className="font-display text-4xl leading-none tabular-nums sm:text-5xl">
        {String(value).padStart(2, "0")}
      </span>
      <span className="mt-2 text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

export function InternshipPage() {
  const { profile, isIntern } = useAuth()
  const clients = useInternClients(isIntern)
  const submissions = useClientSubmissions({ enabled: isIntern })
  const now = useNow()
  const t = useT()

  if (!isIntern || !profile) return <Navigate to="/" replace />

  const status = internshipStatus(profile, clients.data ?? [], now, submissions.data ?? [])
  const { days, hours, minutes, seconds } = splitDuration(status?.remainingMs ?? 0)
  const myClients = (clients.data ?? []).filter((c) => c.intern_id === profile.id)
  const mySubmissions = (submissions.data ?? []).filter((s) => s.employee_id === profile.id)

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("სტაჟირება", "Internship")}
        title={t("ჩემი სტაჟირება", "My internship")}
        description={t(
          `გუნდში დასარჩენად ${INTERN_DAYS} დღეში სულ მცირე ${CLIENTS_REQUIRED} კლიენტი უნდა მოიყვანოთ.`,
          `To stay on the team, bring in at least ${CLIENTS_REQUIRED} client within ${INTERN_DAYS} days.`
        )}
      />

      {status ? (
        <section
          className={cn(
            "rounded-3xl border p-5 sm:p-8",
            status.expired ? "bg-secondary/60" : status.qualified ? "bg-emerald-50" : "bg-lumen-soft/70"
          )}
        >
          {status.expired ? (
            <div className="flex items-start gap-3">
              <TimerOff className="mt-1 size-5 shrink-0 text-muted-foreground" />
              <div>
                <h2 className="font-display text-3xl tracking-tight">{t("სტაჟირების ვადა დასრულდა", "Your internship has ended")}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {status.qualified
                    ? t(
                        `თქვენ მოიყვანეთ ${status.clientCount} კლიენტი. ადმინისტრატორი მალე დაადასტურებს თქვენს დარჩენას გუნდში.`,
                        `You brought in ${status.clientCount} ${status.clientCount === 1 ? "client" : "clients"}. An administrator will soon confirm that you're staying on the team.`
                      )
                    : t(
                        "ამ პერიოდში კლიენტი არ დაფიქსირებულა. საბოლოო გადაწყვეტილებას ადმინისტრატორი მიიღებს.",
                        "No clients were recorded during this period. An administrator will make the final decision."
                      )}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  {t("დღე", "Day")} {status.day}/{INTERN_DAYS} · {t("დარჩენილი დრო", "Time remaining")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("დასრულდება", "Ends")}: {formatDate(status.endsAt, { withTime: true })}
                </p>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3" role="timer" aria-live="off">
                <CountdownBlock value={days} label={t("დღე", "Days")} />
                <CountdownBlock value={hours} label={t("საათი", "Hours")} />
                <CountdownBlock value={minutes} label={t("წუთი", "Minutes")} />
                <CountdownBlock value={seconds} label={t("წამი", "Seconds")} />
              </div>
              <div className="mt-5 flex gap-1.5" aria-hidden="true">
                {Array.from({ length: INTERN_DAYS }).map((_, i) => (
                  <span
                    key={i}
                    className={cn("h-1.5 flex-1 rounded-full", i < status.day ? "bg-lumen-strong" : "bg-foreground/10")}
                  />
                ))}
              </div>
              <p className={cn("mt-5 flex items-center gap-2 text-sm font-medium", status.qualified && "text-emerald-800")}>
                {status.qualified ? <CheckCircle2 className="size-4" /> : null}
                {status.qualified
                  ? t(
                      `პირობა შესრულებულია: მოიყვანეთ ${status.clientCount} კლიენტი.`,
                      `Requirement met: you brought in ${status.clientCount} ${status.clientCount === 1 ? "client" : "clients"}.`
                    )
                  : t(
                      `კლიენტები: ${status.clientCount}/${CLIENTS_REQUIRED} — ჯერ კლიენტი არ მოგიყვანიათ.`,
                      `Clients: ${status.clientCount}/${CLIENTS_REQUIRED} — you haven't brought in a client yet.`
                    )}
              </p>
              {status.pendingCount ? (
                <p className="mt-2 flex items-center gap-2 text-sm text-amber-800">
                  <Clock3 className="size-4" />
                  {t(
                    `${status.pendingCount} კლიენტი ელოდება ადმინისტრატორის დადასტურებას. დადასტურებამდე ის არ ჩაითვლება.`,
                    `${status.pendingCount} ${status.pendingCount === 1 ? "client is" : "clients are"} waiting for an administrator's approval and won't count until approved.`
                  )}
                </p>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        {status && !status.expired ? <SubmitClientForm /> : null}

        <section className="space-y-3">
          <h2 className="font-semibold">{t("ჩემი კლიენტები", "My clients")}</h2>
          {clients.isPending || submissions.isPending ? (
            <Skeleton className="h-32 rounded-2xl" />
          ) : clients.error || submissions.error ? (
            <ErrorState
              error={clients.error ?? submissions.error}
              onRetry={() => {
                void clients.refetch()
                void submissions.refetch()
              }}
            />
          ) : !myClients.length && !mySubmissions.length ? (
            <EmptyState
              icon={Users}
              title={t("კლიენტები ჯერ არ გყავთ", "You have no clients yet")}
              description={t(
                "როგორც კი კლიენტს მოიყვანთ, დაარეგისტრირეთ ის — ადმინისტრატორის დადასტურების შემდეგ ჩაითვლება.",
                "As soon as you bring in a client, register them — they count once an administrator approves them."
              )}
            />
          ) : (
            <div className="space-y-3">
            {mySubmissions.length ? <SubmissionList submissions={mySubmissions} allowWithdraw /> : null}
            {myClients.length ? (
            <ul className="divide-y rounded-2xl border bg-card">
              {myClients.map((c) => (
                <li key={c.id} className="px-5 py-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{c.client_name}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">{formatDate(c.created_at)}</span>
                  </div>
                  {c.contact ? <p className="text-sm text-muted-foreground">{c.contact}</p> : null}
                  {c.note ? <p className="mt-1 text-sm whitespace-pre-line text-foreground/80">{c.note}</p> : null}
                </li>
              ))}
            </ul>
            ) : null}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
