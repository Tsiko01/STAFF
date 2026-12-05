import { useMemo, useState } from "react"
import { BellRing, CheckCircle2, GraduationCap, Hourglass, Trash2, UserCheck, UserX, XCircle } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { SubmissionStatusBadge } from "@/components/clients/submission-status"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  useClientSubmissions,
  useDecideIntern,
  useDeleteInternClient,
  useInternClients,
  useInternOverview,
  useProfiles,
} from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { useT } from "@/lib/i18n"
import {
  CLIENTS_REQUIRED,
  INTERN_DAYS,
  formatCountdown,
  internshipStatus,
  useNow,
  type InternshipStatus,
} from "@/lib/internship"
import { cn } from "@/lib/utils"
import type { InternClient, Profile } from "@/types/database"

type Decision = { profile: Profile; keep: boolean }

function StatusBadge({ status }: { status: InternshipStatus }) {
  const t = useT()
  if (!status.expired) {
    return (
      <Badge variant="outline" className="gap-1 border-lumen/50 bg-lumen-soft text-lumen-strong">
        <Hourglass />
        {t("მიმდინარე · დღე", "In progress · Day")} {status.day}/{INTERN_DAYS}
      </Badge>
    )
  }
  return status.qualified ? (
    <Badge variant="outline" className="gap-1 border-emerald-600/30 bg-emerald-50 text-emerald-800">
      <CheckCircle2 />
      {t("ვადა ამოიწურა · პირობა შესრულდა", "Ended · Requirement met")}
    </Badge>
  ) : (
    <Badge variant="outline" className="gap-1 border-destructive/30 bg-destructive/5 text-destructive">
      <XCircle />
      {t("ვადა ამოიწურა · კლიენტი არ მოუყვანია", "Ended · No client brought in")}
    </Badge>
  )
}

export function AdminInternsPage() {
  const profiles = useProfiles()
  const clients = useInternClients()
  const overview = useInternOverview()
  const submissions = useClientSubmissions()
  const decide = useDecideIntern()
  const deleteClient = useDeleteInternClient()
  const now = useNow()
  const [decision, setDecision] = useState<Decision | null>(null)
  const [clientToDelete, setClientToDelete] = useState<InternClient | null>(null)
  const t = useT()

  const interns = useMemo(() => {
    const list = (profiles.data ?? [])
      .filter((p) => p.role === "intern")
      .map((p) => ({ profile: p, status: internshipStatus(p, clients.data ?? [], now, submissions.data ?? []) }))
    // Decisions waiting first, then by time left.
    return list.sort(
      (a, b) =>
        Number(b.status?.expired ?? false) - Number(a.status?.expired ?? false) ||
        (a.status?.remainingMs ?? 0) - (b.status?.remainingMs ?? 0)
    )
  }, [profiles.data, clients.data, submissions.data, now])

  const awaiting = interns.filter((i) => i.status?.expired).length
  const active = interns.length - awaiting
  const qualified = interns.filter((i) => i.status?.qualified).length
  const serverStatus = useMemo(
    () => new Map((overview.data ?? []).map((o) => [o.intern_id, o])),
    [overview.data]
  )

  const applyDecision = async () => {
    if (!decision) return
    const name = decision.profile.full_name || decision.profile.email
    try {
      await decide.mutateAsync({ id: decision.profile.id, keep: decision.keep })
      toast.success(
        decision.keep
          ? t(`${name} დარჩა გუნდში თანამშრომლად`, `${name} is staying on the team as staff`)
          : t(`${name}: წვდომა მოხსნილია`, `${name}: access removed`)
      )
    } catch (err) {
      toast.error(t("გადაწყვეტილების შენახვა ვერ მოხერხდა", "Couldn't save the decision"), { description: errorMessage(err) })
      throw err
    }
  }

  const confirmDeleteClient = async () => {
    if (!clientToDelete) return
    try {
      await deleteClient.mutateAsync(clientToDelete.id)
      toast.success(t(`„${clientToDelete.client_name}“ წაიშალა`, `"${clientToDelete.client_name}" deleted`))
    } catch (err) {
      toast.error(t("კლიენტის წაშლა ვერ მოხერხდა", "Couldn't delete client"), { description: errorMessage(err) })
      throw err
    }
  }

  const isPending = profiles.isPending || clients.isPending || submissions.isPending
  const error = profiles.error ?? clients.error ?? submissions.error

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">{t("მიმდინარე სტაჟირებები", "Active internships")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : active}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">{t("პირობა შესრულებულია", "Requirement met")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : qualified}</p>
        </div>
        <div className={cn("col-span-2 rounded-2xl border bg-card p-4 sm:col-span-1", awaiting > 0 && "border-lumen/60 bg-lumen-soft/60")}>
          <p className="text-xs font-medium text-muted-foreground">{t("ელოდება გადაწყვეტილებას", "Awaiting decision")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : awaiting}</p>
        </div>
      </div>

      <AdminCard
        title={t("სტაჟიორები", "Interns")}
        description={t(
          `სტაჟიორის როლის მინიჭებისას ავტომატურად იწყება ${INTERN_DAYS}-დღიანი ათვლა. ამ დროში სულ მცირე ${CLIENTS_REQUIRED} კლიენტი უნდა მოიყვანოს. ${INTERN_DAYS} დღის განმავლობაში სტაჟიორი ყოველდღე ავტომატურად იღებს შეხსენებას, რამდენი დრო დარჩა; ვადის ამოწურვისას თქვენ მიიღებთ შეტყობინებას.`,
          `Giving someone the intern role automatically starts a ${INTERN_DAYS}-day countdown. In that time they must bring in at least ${CLIENTS_REQUIRED} client. Every day of the ${INTERN_DAYS} days, the intern gets an automatic reminder of how much time is left; when the time is up, you'll get a notification.`
        )}
      >
        {isPending ? (
          <ListSkeletonRows rows={3} />
        ) : error ? (
          <ErrorState
            className="m-5 border-0"
            error={error}
            onRetry={() => {
              void profiles.refetch()
              void clients.refetch()
              void submissions.refetch()
            }}
          />
        ) : !interns.length ? (
          <EmptyState
            className="m-5"
            icon={GraduationCap}
            title={t("სტაჟიორები არ არის", "No interns")}
            description={t(
              "სტაჟიორის დასანიშნად გადადით „თანამშრომლები და როლები“ ჩანართზე და აირჩიეთ როლი „სტაჟიორი“.",
              'To add an intern, go to the "Staff & roles" tab and choose the "Intern" role.'
            )}
          />
        ) : (
          <ul className="divide-y">
            {interns.map(({ profile, status }) => {
              const theirClients = (clients.data ?? []).filter((c) => c.intern_id === profile.id)
              const theirSubmissions = (submissions.data ?? []).filter((s) => s.employee_id === profile.id)
              const server = serverStatus.get(profile.id)
              return (
                <li key={profile.id} className={cn("px-5 py-5 sm:px-6", status?.expired && "bg-secondary/40")}>
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar profile={profile} className="size-10" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{profile.full_name || t("უსახელო წევრი", "Unnamed member")}</p>
                        <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
                      </div>
                    </div>

                    {status ? (
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                        <StatusBadge status={status} />
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {status.expired ? t("დასრულდა", "Ended") : t("დარჩენილი დრო", "Time remaining")}
                          </p>
                          <p className="font-mono font-semibold tabular-nums">
                            {status.expired ? formatDate(status.endsAt, { withTime: true }) : formatCountdown(status.remainingMs)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">{t("შეხსენებები", "Reminders")}</p>
                          <p className="flex items-center gap-1.5 font-semibold tabular-nums">
                            <BellRing className="size-3.5 text-muted-foreground" />
                            {server ? server.reminders_sent : "–"}
                            {server?.last_reminder_at ? (
                              <span className="text-xs font-normal text-muted-foreground">
                                · {t("ბოლო", "last")} {formatDate(server.last_reminder_at, { withTime: true })}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">{t("კლიენტები", "Clients")}</p>
                          <p className={cn("font-semibold tabular-nums", status.qualified ? "text-emerald-700" : "text-foreground")}>
                            {status.clientCount}/{CLIENTS_REQUIRED}
                            {status.pendingCount ? (
                              <Link
                                to="/admin/verification"
                                className="ml-1.5 text-xs font-normal text-amber-700 hover:underline"
                              >
                                +{status.pendingCount} {t("შესამოწმებელი", "to verify")}
                              </Link>
                            ) : null}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">{t("დაწყების დრო არ არის ცნობილი", "Start time unknown")}</p>
                    )}
                  </div>

                  {theirClients.length ? (
                    <ul className="mt-4 space-y-1.5 rounded-xl border bg-card p-3 text-sm">
                      {theirClients.map((c) => (
                        <li key={c.id} className="flex items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <span className="font-medium">{c.client_name}</span>
                            {c.contact ? <span className="text-muted-foreground"> · {c.contact}</span> : null}
                            {c.note ? <p className="text-xs text-muted-foreground">{c.note}</p> : null}
                          </div>
                          <span className="shrink-0 text-xs text-muted-foreground">{formatDate(c.created_at)}</span>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setClientToDelete(c)}
                                aria-label={`${t("წაშლა", "Delete")}: ${c.client_name}`}
                                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t("წაშლა", "Delete")}</TooltipContent>
                          </Tooltip>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {theirSubmissions.length ? (
                    <ul className="mt-3 space-y-1.5 rounded-xl border bg-card p-3 text-sm">
                      {theirSubmissions.map((s) => (
                        <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="min-w-0 flex-1 truncate">
                            <span className="font-medium">{s.client_name}</span>
                            <span className="text-muted-foreground"> · {s.client_phone}</span>
                          </span>
                          <SubmissionStatusBadge status={s.status} />
                          <span className="shrink-0 text-xs text-muted-foreground">{formatDate(s.created_at)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {status?.expired ? (
                    <div className="mt-4 flex flex-col gap-2 rounded-xl border border-dashed bg-card p-4 sm:flex-row sm:items-center">
                      <p className="flex-1 text-sm">
                        {status.qualified
                          ? t(
                              `${INTERN_DAYS} დღე დასრულდა და პირობა შესრულებულია — შეგიძლიათ დატოვოთ გუნდში.`,
                              `The ${INTERN_DAYS} days are over and the requirement is met — you can keep them on the team.`
                            )
                          : t(
                              `${INTERN_DAYS} დღე დასრულდა, კლიენტი არ მოუყვანია.`,
                              `The ${INTERN_DAYS} days are over and no client was brought in.`
                            )}
                      </p>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span tabIndex={status.qualified ? undefined : 0}>
                            <Button
                              disabled={!status.qualified}
                              onClick={() => setDecision({ profile, keep: true })}
                              className="w-full sm:w-auto"
                            >
                              <UserCheck data-icon="inline-start" />
                              {t("ბიზნესში დატოვება", "Keep on the team")}
                            </Button>
                          </span>
                        </TooltipTrigger>
                        {!status.qualified ? (
                          <TooltipContent>
                            {t(
                              `დასატოვებლად საჭიროა სულ მცირე ${CLIENTS_REQUIRED} კლიენტი`,
                              `At least ${CLIENTS_REQUIRED} client is needed to keep them`
                            )}
                          </TooltipContent>
                        ) : null}
                      </Tooltip>
                      <Button
                        variant={status.qualified ? "outline" : "destructive"}
                        onClick={() => setDecision({ profile, keep: false })}
                      >
                        <UserX data-icon="inline-start" />
                        {t("ბიზნესიდან გაშვება", "Let go")}
                      </Button>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </AdminCard>

      <ConfirmDialog
        open={Boolean(decision)}
        onOpenChange={(open) => !open && setDecision(null)}
        title={
          decision?.keep
            ? t(
                `${decision.profile.full_name || decision.profile.email} — დავტოვოთ ბიზნესში?`,
                `Keep ${decision.profile.full_name || decision.profile.email} on the team?`
              )
            : t(
                `${decision?.profile.full_name || decision?.profile.email || ""} — გავუშვათ ბიზნესიდან?`,
                `Let ${decision?.profile.full_name || decision?.profile.email || ""} go?`
              )
        }
        description={
          decision?.keep
            ? t("სტაჟიორი გახდება თანამშრომელი და ათვლა შეწყდება.", "The intern becomes a staff member and the countdown stops.")
            : t(
                "პლატფორმაზე წვდომა მოეხსნება. საჭიროების შემთხვევაში მისი ხელახლა დამატება შესაძლებელია „თანამშრომლები და როლები“ ჩანართიდან.",
                'Their access to the platform will be removed. If needed, you can add them again from the "Staff & roles" tab.'
              )
        }
        confirmLabel={decision?.keep ? t("ბიზნესში დატოვება", "Keep on the team") : t("ბიზნესიდან გაშვება", "Let go")}
        destructive={!decision?.keep}
        onConfirm={applyDecision}
      />
      <ConfirmDialog
        open={Boolean(clientToDelete)}
        onOpenChange={(open) => !open && setClientToDelete(null)}
        title={t(`წავშალოთ „${clientToDelete?.client_name ?? ""}“?`, `Delete "${clientToDelete?.client_name ?? ""}"?`)}
        description={t(
          "კლიენტი აღარ ჩაითვლება სტაჟიორის შედეგში. ამ მოქმედების გაუქმება შეუძლებელია.",
          "The client will no longer count toward the intern's result. This can't be undone."
        )}
        onConfirm={confirmDeleteClient}
      />
    </div>
  )
}
