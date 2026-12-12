import { ArrowLeft, Inbox, Medal, UserX } from "lucide-react"
import { Link, useParams } from "react-router"

import { AdminCard } from "@/components/admin/admin-ui"
import { EmailHistory } from "@/components/admin/email-history"
import { MonthStatusBadge, TargetProgressBar } from "@/components/analytics/monthly-targets"
import { currentMonthStart, daysLeftInMonth, monthLabel } from "@/lib/automation"
import { PerformanceOverview } from "@/components/analytics/performance-overview"
import { SubmissionChartCard } from "@/components/analytics/submission-chart"
import { SubmissionList } from "@/components/clients/submission-list"
import { SectionHeading } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useClientSubmissions, useEmailNotifications, useEmployeePerformance, useMonthlyPerformance } from "@/lib/data"
import { formatDate } from "@/lib/format"
import { useT, type Text } from "@/lib/i18n"
import type { AppRole, EmailNotification, EmployeeMonthlyPerformance } from "@/types/database"

const ROLE_LABEL: Record<AppRole, Text> = {
  admin: ["ადმინი", "Admin"],
  staff: ["თანამშრომელი", "Staff"],
  intern: ["სტაჟიორი", "Intern"],
  pending: ["წვდომის გარეშე", "No access"],
}

/** This month's target, previous months and the automated-email log. */
function MonthlyPerformance({
  months,
  pending,
  emails,
}: {
  /** Newest month first. */
  months: EmployeeMonthlyPerformance[]
  /** Submissions referred this month and still waiting for review. */
  pending: number
  emails: EmailNotification[]
}) {
  const t = useT()
  const now = months.find((m) => m.month_start === currentMonthStart())
  const previous = months.filter((m) => m.id !== now?.id)
  const daysLeft = now ? daysLeftInMonth(now.month_start) : 0

  return (
    <AdminCard
      title={t("თვის გეგმა და ისტორია", "Monthly target & history")}
      description={t(
        "მხოლოდ დადასტურებული (დუბლიკატის გარეშე) კლიენტები ითვლება, მოყვანის თარიღის თვის მიხედვით (თბილისის დრო).",
        "Only approved, non-duplicate clients count, by the month they were referred (Tbilisi time)."
      )}
    >
      {now ? (
        <div className="space-y-3 border-b px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-sm font-medium">
              {monthLabel(now.month_start)}
              <MonthStatusBadge status={now.status} />
            </p>
            <p className="text-xs text-muted-foreground">
              {now.status === "achieved"
                ? t(
                    `შესრულდა ${formatDate(now.target_met_at!, { withTime: true })} — შეხსენებები შეჩერებულია შემდეგ თვემდე`,
                    `Reached on ${formatDate(now.target_met_at!, { withTime: true })} — reminders paused until next month`
                  )
                : t(
                    `აკლია ${now.remaining_clients} · დარჩა ${daysLeft} დღე`,
                    `${now.remaining_clients} more needed · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`
                  )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <TargetProgressBar approved={now.qualified_clients} target={now.target} />
            <span className="shrink-0 text-lg font-semibold tabular-nums">
              {now.qualified_clients}/{now.target}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">{t("დარჩენილი კლიენტები", "Remaining clients")}</dt>
              <dd className="font-semibold tabular-nums">{now.remaining_clients}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("მოლოდინში", "Awaiting review")}</dt>
              <dd className="font-semibold tabular-nums">{pending}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("შეხსენებები (შექმნილი)", "Reminders (created)")}</dt>
              <dd className="font-semibold tabular-nums">{now.reminders_sent}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("შემდეგი შეხსენება", "Next reminder")}</dt>
              <dd className="font-semibold tabular-nums">
                {now.status === "in_progress" && now.next_reminder_at
                  ? formatDate(now.next_reminder_at, { withTime: true })
                  : "—"}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}

      {previous.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-2 pl-5 font-medium sm:pl-6">{t("თვე", "Month")}</th>
                <th className="px-2 py-2 text-right font-medium">{t("დადასტურებული", "Qualified")}</th>
                <th className="py-2 pr-5 pl-2 text-right font-medium sm:pr-6">{t("სტატუსი", "Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {previous.map((h) => (
                <tr key={h.id}>
                  <td className="py-2.5 pr-2 pl-5 sm:pl-6">{monthLabel(h.month_start)}</td>
                  <td className="px-2 py-2.5 text-right font-semibold tabular-nums">
                    {h.qualified_clients}/{h.target}
                  </td>
                  <td className="py-2.5 pr-5 pl-2 text-right sm:pr-6">
                    <MonthStatusBadge status={h.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="px-5 py-4 text-sm text-muted-foreground sm:px-6">
          {t("წინა თვეების მონაცემები ჯერ არ არის.", "No previous months yet.")}
        </p>
      )}

      <div className="border-t px-5 py-4 sm:px-6">
        <EmailHistory emails={emails} />
      </div>
    </AdminCard>
  )
}

/** One employee's or intern's full performance profile (admins only — route + RLS). */
export function AdminEmployeePage() {
  const { employeeId = "" } = useParams()
  const t = useT()
  const performance = useEmployeePerformance()
  const submissions = useClientSubmissions({ employeeId })
  // Secondary data: the page still renders if these can't load.
  const months = useMonthlyPerformance(employeeId)
  const emails = useEmailNotifications(employeeId)

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ml-2">
      <Link to="/admin/analytics">
        <ArrowLeft data-icon="inline-start" />
        {t("ყველა თანამშრომელი", "All employees")}
      </Link>
    </Button>
  )

  if (performance.error || submissions.error) {
    return (
      <div className="space-y-4">
        {back}
        <ErrorState
          error={performance.error ?? submissions.error}
          onRetry={() => {
            void performance.refetch()
            void submissions.refetch()
          }}
        />
      </div>
    )
  }

  if (performance.isPending) {
    return (
      <div className="space-y-6">
        {back}
        <Skeleton className="h-16 rounded-2xl" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      </div>
    )
  }

  const ranked = [...performance.data].sort((a, b) => b.approved - a.approved || a.rejected - b.rejected)
  const perf = ranked.find((p) => p.employee_id === employeeId)

  if (!perf) {
    return (
      <div className="space-y-4">
        {back}
        <EmptyState
          icon={UserX}
          title={t("თანამშრომელი ვერ მოიძებნა", "Employee not found")}
          description={t(
            "ეს ადამიანი არ არის თანამშრომელი ან სტაჟიორი და კლიენტი არ დაურეგისტრირებია.",
            "This person isn't staff or an intern and hasn't registered any clients."
          )}
        />
      </div>
    )
  }

  const position = ranked.findIndex((p) => p.employee_id === employeeId) + 1

  return (
    <div className="space-y-6">
      {back}

      <header className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <UserAvatar profile={perf} className="size-14" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-semibold">{perf.full_name || perf.email}</h2>
            <Badge variant="secondary">{t(...ROLE_LABEL[perf.role])}</Badge>
          </div>
          <p className="truncate text-sm text-muted-foreground">{perf.email}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {perf.last_approved_at
              ? t(`ბოლო დადასტურება: ${formatDate(perf.last_approved_at)}`, `Last approval: ${formatDate(perf.last_approved_at)}`)
              : t("დადასტურებული კლიენტი ჯერ არ ჰყავს", "No approved clients yet")}
          </p>
        </div>
        {perf.approved > 0 ? (
          <div className="flex items-center gap-2 rounded-xl bg-lumen-soft px-3 py-2 text-sm ring-1 ring-lumen/40">
            <Medal className="size-4 text-lumen-strong" />
            <span>
              {t("ადგილი ლიდერბორდზე:", "Leaderboard rank:")}{" "}
              <span className="font-semibold tabular-nums">
                #{position} / {ranked.length}
              </span>
            </span>
          </div>
        ) : null}
      </header>

      <PerformanceOverview perf={perf} />

      {perf.role === "staff" || months.data?.length || emails.data?.length ? (
        <MonthlyPerformance
          months={months.data ?? []}
          pending={
            (submissions.data ?? []).filter(
              (s) => s.status === "pending" && s.referral_date.startsWith(currentMonthStart().slice(0, 7))
            ).length
          }
          emails={emails.data ?? []}
        />
      ) : null}

      <SubmissionChartCard employeeId={employeeId} />

      <section className="space-y-3">
        <SectionHeading
          title={t("კლიენტების სრული ისტორია", "Complete client acquisition history")}
          description={t(
            `${perf.total_submissions} განაცხადი · მოლოდინში მყოფი განაცხადები განიხილეთ „კლიენტების დადასტურების“ ჩანართზე.`,
            `${perf.total_submissions} submissions · Review pending ones in the Client verification tab.`
          )}
          actions={
            perf.pending > 0 ? (
              <Button asChild size="sm" variant="outline">
                <Link to="/admin/verification">{t("მოლოდინში მყოფის განხილვა", "Review pending")}</Link>
              </Button>
            ) : null
          }
        />
        {submissions.isPending ? (
          <Skeleton className="h-40 rounded-2xl" />
        ) : !submissions.data?.length ? (
          <EmptyState icon={Inbox} title={t("განაცხადები არ არის", "No submissions")} />
        ) : (
          <SubmissionList submissions={submissions.data} />
        )}
      </section>
    </div>
  )
}
