import { useMemo, useState } from "react"
import { AlertTriangle, BellRing, CheckCircle2, GraduationCap, History, Hourglass, Trash2, UserCheck, UserX, XCircle } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { EmailHistory } from "@/components/admin/email-history"
import { SubmissionStatusBadge } from "@/components/clients/submission-status"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { DatabaseUpdateNotice, EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  useClientSubmissions,
  useDecideIntern,
  useDeleteInternClient,
  useEmailNotifications,
  useInternClients,
  useInternOverview,
  useInternships,
  useProfiles,
} from "@/lib/data"
import { errorMessage, formatDate, isSchemaMissing } from "@/lib/format"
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
import type { InternClient, Internship, InternshipRecordStatus, Profile } from "@/types/database"

type Decision = { profile: Profile; keep: boolean }

const HISTORY_STATUS: Record<InternshipRecordStatus, { label: [string, string]; className: string }> = {
  active: { label: ["მიმდინარე", "In progress"], className: "border-lumen/50 bg-lumen-soft text-lumen-strong" },
  awaiting_decision: { label: ["ელოდება გადაწყვეტილებას", "Awaiting decision"], className: "border-amber-600/30 bg-amber-50 text-amber-800" },
  approved: { label: ["დადასტურდა", "Approved"], className: "border-emerald-600/30 bg-emerald-50 text-emerald-800" },
  rejected: { label: ["უარყოფილია", "Rejected"], className: "border-destructive/30 bg-destructive/5 text-destructive" },
  cancelled: { label: ["შეწყდა (როლი შეიცვალა)", "Ended (role changed)"], className: "border-dashed text-muted-foreground" },
}

/** Day x of 7 as a bar; full once the internship is over. */
function DayProgress({ status }: { status: InternshipStatus }) {
  const t = useT()
  const day = status.expired ? INTERN_DAYS : status.day
  return (
    <div className="min-w-40">
      <p className="text-xs text-muted-foreground">
        {t("პროგრესი", "Progress")} · {t("დღე", "Day")} {day}/{INTERN_DAYS}
      </p>
      <div className="mt-1.5 flex gap-1" aria-hidden="true">
        {Array.from({ length: INTERN_DAYS }).map((_, i) => (
          <span
            key={i}
            className={cn("h-1.5 flex-1 rounded-full", i < day ? (status.expired ? "bg-amber-500" : "bg-lumen-strong") : "bg-secondary")}
          />
        ))}
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: InternshipStatus }) {
  const t = useT()
  if (!status.expired) {
    return status.qualified ? (
      <Badge variant="outline" className="gap-1 border-emerald-600/30 bg-emerald-50 text-emerald-800">
        <CheckCircle2 />
        {t("დღე", "Day")} {status.day}/{INTERN_DAYS} · {t("პირობა შესრულდა", "Requirement met")}
      </Badge>
    ) : (
      <Badge variant="outline" className="gap-1 border-lumen/50 bg-lumen-soft text-lumen-strong">
        <Hourglass />
        {t("მიმდინარე · დღე", "In progress · Day")} {status.day}/{INTERN_DAYS}
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="h-auto w-auto max-w-full gap-1 border-amber-600/40 bg-amber-50 py-0.5 whitespace-normal text-amber-900">
      <AlertTriangle />
      {t("ელოდება გადაწყვეტილებას (ვადაგადაცილებული)", "Awaiting decision (overdue)")}
      {status.qualified ? (
        <CheckCircle2 className="text-emerald-700" aria-label={t("პირობა შესრულდა", "Requirement met")} />
      ) : (
        <XCircle className="text-destructive" aria-label={t("კლიენტი არ ჰყავს", "No client")} />
      )}
    </Badge>
  )
}

/** Every finished internship (approved / rejected / ended), newest first. */
function InternshipHistory({ rows, people }: { rows: Internship[]; people: Map<string, Profile> }) {
  const t = useT()
  const name = (id: string | null) => {
    const p = id ? people.get(id) : undefined
    if (!p) return "—"
    return `${p.full_name || p.email}${p.deleted_at ? ` (${t("წაშლილი", "deleted")})` : ""}`
  }
  return (
    <AdminCard
      title={t("სტაჟირებების ისტორია", "Internship history")}
      description={t(
        "დასრულებული სტაჟირებები და მიღებული გადაწყვეტილებები. ისტორია არასდროს იშლება.",
        "Finished internships and the decisions made. History is never deleted."
      )}
    >
      {!rows.length ? (
        <EmptyState className="m-5" icon={History} title={t("ისტორია ჯერ ცარიელია", "No history yet")} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 pl-5 font-medium sm:pl-6">{t("სტაჟიორი", "Intern")}</th>
                <th className="px-2 py-2 font-medium">{t("პერიოდი", "Period")}</th>
                <th className="px-2 py-2 font-medium">{t("შედეგი", "Outcome")}</th>
                <th className="py-2 pr-5 pl-2 font-medium sm:pr-6">{t("გადაწყვიტა", "Decided by")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="max-w-48 truncate py-2.5 pr-2 pl-5 font-medium sm:pl-6">{name(r.user_id)}</td>
                  <td className="px-2 py-2.5 whitespace-nowrap text-muted-foreground tabular-nums">
                    {formatDate(r.started_at)} – {formatDate(r.ends_at)}
                  </td>
                  <td className="px-2 py-2.5">
                    <Badge variant="outline" className={HISTORY_STATUS[r.status].className}>
                      {t(...HISTORY_STATUS[r.status].label)}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-5 pl-2 text-muted-foreground sm:pr-6">
                    {r.decided_at ? (
                      <span className="whitespace-nowrap">
                        {name(r.decided_by)} · {formatDate(r.decided_at, { withTime: true })}
                      </span>
                    ) : (
                      (r.decision_note ?? "—")
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminCard>
  )
}

export function AdminInternsPage() {
  const profiles = useProfiles()
  const clients = useInternClients()
  const overview = useInternOverview()
  const submissions = useClientSubmissions()
  // Secondary data: the list still loads if the email log can't.
  const emails = useEmailNotifications(null)
  const internships = useInternships(null)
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
  const peopleById = useMemo(() => new Map((profiles.data ?? []).map((p) => [p.id, p])), [profiles.data])
  const openInternship = useMemo(
    () =>
      new Map(
        (internships.data ?? [])
          .filter((i) => i.status === "active" || i.status === "awaiting_decision")
          .map((i) => [i.user_id, i])
      ),
    [internships.data]
  )
  const finished = (internships.data ?? []).filter((i) => i.status !== "active" && i.status !== "awaiting_decision")
  const active = interns.length - awaiting
  const qualified = interns.filter((i) => i.status?.qualified).length
  const emailsByIntern = useMemo(() => {
    const map = new Map<string, NonNullable<typeof emails.data>>()
    for (const e of emails.data ?? []) {
      if (!e.email_type.startsWith("intern_") || e.email_type === "intern_awaiting_decision") continue
      map.set(e.user_id, [...(map.get(e.user_id) ?? []), e])
    }
    return map
  }, [emails.data])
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
          ? t(`${name} დადასტურდა და ახლა თანამშრომელია`, `${name} is approved and now staff`)
          : t(`${name}: სტაჟირება უარყოფილია`, `${name}: internship rejected`),
        {
          description: t(
            "გადაწყვეტილების ელფოსტა ჩადგა რიგში — მიწოდების სტატუსი ჩანს „ელფოსტა“ ჩანართში.",
            "The decision email is queued — delivery status is on the Emails tab."
          ),
        }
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

  // Client submissions, internship history and emails come from newer migrations.
  // If the database doesn't have them yet, the interns themselves still show.
  const submissionsMissing = isSchemaMissing(submissions.error)
  const internshipsMissing = isSchemaMissing(internships.error)
  const databaseBehind = submissionsMissing || internshipsMissing || isSchemaMissing(emails.error)
  const isPending = profiles.isPending || clients.isPending || (submissions.isPending && !submissions.error)
  const error = profiles.error ?? clients.error ?? (submissionsMissing ? null : submissions.error)

  return (
    <div className="space-y-6">
      {databaseBehind ? <DatabaseUpdateNotice compact /> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">{t("სტაჟიორები სულ", "Total interns")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : interns.length}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">{t("მიმდინარე სტაჟირებები", "Active internships")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : active}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">{t("პირობა შესრულებულია", "Requirement met")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : qualified}</p>
        </div>
        <div className={cn("rounded-2xl border bg-card p-4", awaiting > 0 && "border-lumen/60 bg-lumen-soft/60")}>
          <p className="text-xs font-medium text-muted-foreground">{t("ელოდება გადაწყვეტილებას", "Awaiting decision")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : awaiting}</p>
        </div>
      </div>

      <AdminCard
        title={t("სტაჟიორები", "Interns")}
        description={t(
          `სტაჟიორის როლის მინიჭებისას იწყება ზუსტად ${INTERN_DAYS}-დღიანი სტაჟირება. ამ დროში სულ მცირე ${CLIENTS_REQUIRED} კლიენტი უნდა მოიყვანოს. ყოველ 24 საათში სტაჟიორი იღებს შეხსენებას პლატფორმაზე და ელფოსტით. გადაწყვეტილების მიღება შეგიძლიათ ${INTERN_DAYS}-ე დღიდან; სისტემა ავტომატურად არავის აყვანს და არავის უარყოფს — ვადის გასვლისას მიიღებთ შეტყობინებას.`,
          `Giving someone the intern role starts an internship of exactly ${INTERN_DAYS} days. In that time they must bring in at least ${CLIENTS_REQUIRED} client. Every 24 hours the intern is reminded in the app and by email. You can decide from day ${INTERN_DAYS}; nothing is approved or rejected automatically — you'll be notified when the time is up.`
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
                          <p className="text-xs text-muted-foreground">{t("დაწყება", "Started")}</p>
                          <p className="font-semibold tabular-nums">{formatDate(status.startedAt, { withTime: true })}</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {status.expired ? t("დასრულდა", "Ended") : t("დარჩენილი დრო", "Time remaining")}
                          </p>
                          <p className="font-mono font-semibold tabular-nums">
                            {status.expired ? formatDate(status.endsAt, { withTime: true }) : formatCountdown(status.remainingMs)}
                          </p>
                        </div>
                        {!status.expired ? (
                          <div>
                            <p className="text-xs text-muted-foreground">{t("დასრულება", "Ends")}</p>
                            <p className="font-semibold tabular-nums">{formatDate(status.endsAt, { withTime: true })}</p>
                          </div>
                        ) : null}
                        <DayProgress status={status} />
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
                            {openInternship.get(profile.id)?.next_reminder_at && !status.expired ? (
                              <span className="text-xs font-normal text-muted-foreground">
                                · {t("შემდეგი ელფოსტა", "next email")}{" "}
                                {formatDate(openInternship.get(profile.id)!.next_reminder_at!, { withTime: true })}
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

                  {status ? <EmailHistory className="mt-4" emails={emailsByIntern.get(profile.id) ?? []} /> : null}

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

                  {status && (status.expired || status.day >= INTERN_DAYS) ? (
                    <div
                      className={cn(
                        "mt-4 flex flex-col gap-2 rounded-xl border border-dashed bg-card p-4 sm:flex-row sm:items-center",
                        status.expired && "border-amber-500/60"
                      )}
                    >
                      <p className="flex-1 text-sm">
                        {status.expired
                          ? t(
                              `${INTERN_DAYS} დღე დასრულდა ${formatDate(status.endsAt, { withTime: true })}-ზე — გადაწყვეტილება ვადაგადაცილებულია. `,
                              `The ${INTERN_DAYS} days ended on ${formatDate(status.endsAt, { withTime: true })} — the decision is overdue. `
                            )
                          : t(`დღეს სტაჟირების ბოლო, ${INTERN_DAYS}-ე დღეა. `, `Today is the final day (${INTERN_DAYS}) of the internship. `)}
                        {status.qualified
                          ? t("პირობა შესრულებულია — შეგიძლიათ დაადასტუროთ.", "The requirement is met — you can approve.")
                          : t("კლიენტი არ მოუყვანია.", "No client was brought in.")}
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
                              {t("დადასტურება", "Approve")}
                            </Button>
                          </span>
                        </TooltipTrigger>
                        {!status.qualified ? (
                          <TooltipContent>
                            {t(
                              `დასადასტურებლად საჭიროა სულ მცირე ${CLIENTS_REQUIRED} დადასტურებული კლიენტი`,
                              `At least ${CLIENTS_REQUIRED} approved client is needed to approve`
                            )}
                          </TooltipContent>
                        ) : null}
                      </Tooltip>
                      <Button
                        variant={status.qualified ? "outline" : "destructive"}
                        onClick={() => setDecision({ profile, keep: false })}
                      >
                        <UserX data-icon="inline-start" />
                        {t("უარყოფა", "Reject")}
                      </Button>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </AdminCard>

      {internshipsMissing ? null : internships.error ? (
        <ErrorState error={internships.error} onRetry={() => void internships.refetch()} />
      ) : !internships.isPending ? (
        <InternshipHistory rows={finished} people={peopleById} />
      ) : null}

      <ConfirmDialog
        open={Boolean(decision)}
        onOpenChange={(open) => !open && setDecision(null)}
        title={
          decision?.keep
            ? t(
                `${decision.profile.full_name || decision.profile.email} — დავადასტუროთ თანამშრომლად?`,
                `Approve ${decision.profile.full_name || decision.profile.email} as staff?`
              )
            : t(
                `${decision?.profile.full_name || decision?.profile.email || ""} — უარვყოთ სტაჟირება?`,
                `Reject ${decision?.profile.full_name || decision?.profile.email || ""}'s internship?`
              )
        }
        description={
          decision?.keep
            ? t(
                "როლი გახდება „თანამშრომელი“, შეხსენებები შეწყდება, დაიწყება ყოველთვიური მიზნის ათვლა და გაიგზავნება გილოცავთ-ელფოსტა.",
                "The role becomes Staff, reminders stop, monthly target tracking starts and a congratulations email is sent."
              )
            : t(
                "წვდომა მოეხსნება (დაწინაურება არ მოხდება), შეხსენებები შეწყდება და გაიგზავნება შედეგის ელფოსტა. ისტორია შეინახება.",
                "Access is removed (no promotion), reminders stop and an outcome email is sent. History is kept."
              )
        }
        confirmLabel={decision?.keep ? t("დადასტურება", "Approve") : t("უარყოფა", "Reject")}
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
