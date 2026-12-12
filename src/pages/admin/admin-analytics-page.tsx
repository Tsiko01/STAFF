import { useMemo } from "react"
import { AlertTriangle, ArrowRight, CheckCircle2, Hourglass, Mail, Target, TrendingDown, TrendingUp, Trophy, Users } from "lucide-react"
import { Link } from "react-router"

import { AdminCard } from "@/components/admin/admin-ui"
import { MonthlyTargetsCard } from "@/components/analytics/monthly-targets"
import { currentMonthStart } from "@/lib/automation"
import { StatTile } from "@/components/analytics/stat-tile"
import { SubmissionChartCard } from "@/components/analytics/submission-chart"
import { STATUS_META } from "@/lib/submission-status"
import { DatabaseUpdateNotice, EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  useCategories,
  useClientSubmissions,
  useEmployeePerformance,
  useEmailDeliverySeries,
  useInternClients,
  useInternships,
  useMonthlyPerformance,
  usePackages,
  usePaymentOptions,
  useProfiles,
  useSubmissionSeries,
  useTemplates,
} from "@/lib/data"
import { formatPrice, isSchemaMissing, monthName } from "@/lib/format"
import { useLang, useT, type Text } from "@/lib/i18n"
import { localizePackage } from "@/lib/localize"
import { INTERN_DAYS, internshipStatus } from "@/lib/internship"
import { cn } from "@/lib/utils"
import type { AppRole, EmployeePerformance } from "@/types/database"

const MONTHS_SHOWN = 6

type MonthBucket = { key: string; month: number; year: number; value: number }

/** The last MONTHS_SHOWN calendar months (oldest first), counting dates into each. */
function countByMonth(dates: string[]): MonthBucket[] {
  const now = new Date()
  const buckets: MonthBucket[] = []
  for (let i = MONTHS_SHOWN - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, month: d.getMonth(), year: d.getFullYear(), value: 0 })
  }
  const index = new Map(buckets.map((b, i) => [b.key, i]))
  for (const iso of dates) {
    const d = new Date(iso)
    const i = index.get(`${d.getFullYear()}-${d.getMonth()}`)
    if (i !== undefined) buckets[i].value += 1
  }
  return buckets
}

// -----------------------------------------------------------------------------
// Building blocks
// -----------------------------------------------------------------------------

/** Single-series column chart: one bar per month, hover for the exact value. */
function MonthlyColumns({ data, unit }: { data: MonthBucket[]; unit: string }) {
  const t = useT()
  const max = Math.max(1, ...data.map((d) => d.value))
  const last = data[data.length - 1]
  // Georgian month abbreviations take a trailing dot; English ones don't.
  const dot = t(".", "")
  return (
    <div className="px-5 pt-6 pb-4 sm:px-6">
      <div className="relative h-44">
        {/* Recessive baseline + half-way gridline */}
        <div className="absolute inset-x-0 top-1/2 border-t border-border/60" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 border-t border-border" aria-hidden="true" />
        <span className="absolute -top-4 left-0 text-[0.68rem] text-muted-foreground tabular-nums">{max}</span>
        <div className="relative flex h-full items-end gap-[2px]">
          {data.map((d) => (
            <Tooltip key={d.key}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  className="group flex h-full flex-1 flex-col items-center justify-end rounded-md outline-none hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`${monthName(d.month)} ${d.year}: ${d.value} ${unit}`}
                >
                  {d === last && d.value > 0 ? (
                    <span className="mb-1 text-xs font-semibold tabular-nums">{d.value}</span>
                  ) : null}
                  <span
                    className="w-full max-w-6 rounded-t-[4px] bg-lumen-strong transition-opacity group-hover:opacity-80"
                    style={{ height: d.value ? `${(d.value / max) * 100}%` : 0, minHeight: d.value ? 4 : 0 }}
                  />
                </button>
              </TooltipTrigger>
              <TooltipContent>
                {monthName(d.month)}
                {dot} {d.year}: <span className="font-semibold">{d.value}</span> {unit}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>
      <div className="mt-2 flex gap-[2px]">
        {data.map((d) => (
          <span key={d.key} className="flex-1 text-center text-xs text-muted-foreground">
            {monthName(d.month)}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Labelled horizontal bars, values in text ink beside each bar. */
function BarList({ rows }: { rows: { key: string; label: React.ReactNode; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-3 px-5 py-5 sm:px-6">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-3 text-sm">
          <span className="truncate">{r.label}</span>
          <span className="h-3 rounded-r-[4px] bg-secondary">
            <span
              className="block h-full rounded-r-[4px] bg-lumen-strong"
              style={{ width: `${(r.value / max) * 100}%`, minWidth: r.value ? 4 : 0 }}
            />
          </span>
          <span className="text-right font-semibold tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  )
}

function Trend({ current, previous }: { current: number; previous: number }) {
  const t = useT()
  if (current === previous) return <span>{t("იგივე, რაც წინა თვეში", "Same as last month")} ({previous})</span>
  const up = current > previous
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className={cn("inline-flex items-center gap-1", up ? "text-emerald-700" : "text-destructive")}>
      <Icon className="size-3.5" />
      {up ? "+" : "−"}
      {Math.abs(current - previous)} {t("წინა თვესთან შედარებით", "vs. last month")}
    </span>
  )
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

const ROLE_ROWS: { role: AppRole; label: Text }[] = [
  { role: "admin", label: ["ადმინები", "Admins"] },
  { role: "staff", label: ["თანამშრომლები", "Staff"] },
  { role: "intern", label: ["სტაჟიორები", "Interns"] },
  { role: "pending", label: ["ელოდება დადასტურებას", "Awaiting approval"] },
]

function rate(value: number | null) {
  return value === null ? "–" : `${Number.isInteger(value) ? value : value.toFixed(1)}%`
}

/** Ranked by approved clients, then by fewer rejections, then by name. */
function rank(rows: EmployeePerformance[]) {
  return [...rows].sort(
    (a, b) =>
      b.approved - a.approved ||
      a.rejected - b.rejected ||
      (a.full_name || a.email).localeCompare(b.full_name || b.email)
  )
}

export function AdminAnalyticsPage() {
  const profiles = useProfiles()
  const clients = useInternClients()
  const performance = useEmployeePerformance()
  const submissions = useClientSubmissions()
  const months = useSubmissionSeries(null, "month", 2)
  // Automation data: each card handles its own loading / error, the page never waits on it.
  const monthly = useMonthlyPerformance(null)
  const internships = useInternships(null)
  const emailSeries = useEmailDeliverySeries(MONTHS_SHOWN)
  const templates = useTemplates()
  const categories = useCategories()
  const packages = usePackages()
  const paymentOptions = usePaymentOptions()
  const t = useT()
  const lang = useLang()

  const stats = useMemo(() => {
    // Deleted members keep their history (clients count in the totals) but are not part of the team.
    const people = (profiles.data ?? []).filter((p) => !p.deleted_at)
    const perf = performance.data ?? []
    const allClients = clients.data ?? []
    const allSubmissions = submissions.data ?? []

    const roleCounts: Record<AppRole, number> = { admin: 0, staff: 0, intern: 0, pending: 0 }
    for (const p of people) roleCounts[p.role] += 1

    const signupMonths = countByMonth(people.map((p) => p.created_at))

    const internStatuses = people
      .filter((p) => p.role === "intern")
      .map((p) => internshipStatus(p, allClients, undefined, allSubmissions))
      .filter((s) => s !== null)
    const internActive = internStatuses.filter((s) => !s.expired)

    // Company totals are sums of the database's per-person rows.
    const sum = (key: "approved" | "pending" | "rejected" | "approved_today" | "approved_this_week" | "total_submissions") =>
      perf.reduce((total, row) => total + row[key], 0)
    const approved = sum("approved")
    const rejected = sum("rejected")

    return {
      roleCounts,
      members: roleCounts.admin + roleCounts.staff + roleCounts.intern,
      registered: people.length,
      signupMonths,
      internActive: internActive.length,
      internEnded: internStatuses.length - internActive.length,
      internActiveWithClient: internActive.filter((s) => s.qualified).length,
      featured: (packages.data ?? []).find((p) => p.is_featured),
      ranked: rank(perf),
      approved,
      pending: sum("pending"),
      rejected,
      approvedToday: sum("approved_today"),
      approvedWeek: sum("approved_this_week"),
      totalSubmissions: sum("total_submissions"),
      approvalRate: approved + rejected ? Math.round((1000 * approved) / (approved + rejected)) / 10 : null,
    }
  }, [profiles.data, clients.data, packages.data, performance.data, submissions.data])

  // Client-submission figures need migration 20261204000700; automation figures
  // need the email-automation migration. When the database doesn't have them
  // yet, those sections step aside and everything else still shows.
  const submissionQueries = [performance, submissions, months]
  const submissionsMissing = submissionQueries.some((q) => isSchemaMissing(q.error))
  const monthlyMissing = isSchemaMissing(monthly.error)
  const internshipsMissing = isSchemaMissing(internships.error)
  const emailsMissing = isSchemaMissing(emailSeries.error)
  const databaseBehind = submissionsMissing || monthlyMissing || internshipsMissing || emailsMissing
  const queries = [profiles, clients, templates, categories, packages, paymentOptions, ...(submissionsMissing ? [] : submissionQueries)]
  const error = queries.find((q) => q.error)?.error

  if (error) {
    return <ErrorState error={error} onRetry={() => queries.forEach((q) => void q.refetch())} />
  }

  if (queries.some((q) => q.isPending)) {
    return (
      <div className="space-y-6" aria-label={t("ანალიტიკა იტვირთება", "Loading analytics")}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    )
  }

  const [lastMonth, thisMonth] = (months.data ?? []).map((m) => m.approved)
  const thisMonthTargets = (monthly.data ?? []).filter((m) => m.month_start === currentMonthStart())
  const targetsMet = thisMonthTargets.filter((m) => m.status === "achieved").length
  const history = internships.data ?? []
  const internCount = (status: string) => history.filter((i) => i.status === status).length
  const awaiting = internCount("awaiting_decision")
  const emailMonths = emailSeries.data ?? []
  const emailNow = emailMonths[emailMonths.length - 1]
  const emailTotals = emailMonths.reduce(
    (sum, m) => ({ sent: sum.sent + m.sent, failed: sum.failed + m.failed, pending: sum.pending + m.pending }),
    { sent: 0, failed: 0, pending: 0 }
  )
  const top = stats.ranked.slice(0, 5)
  const unnamed = t("უსახელო წევრი", "Unnamed member")

  return (
    <div className="space-y-6">
      {databaseBehind ? <DatabaseUpdateNotice compact /> : null}

      {submissionsMissing ? null : (
        <>
      {/* Headline numbers: company-wide, approved clients only */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={t("დადასტურებული კლიენტები (სულ)", "Approved clients (all time)")}
          value={stats.approved}
          icon={STATUS_META.approved.icon}
          tone={STATUS_META.approved.text}
          note={t(
            `დღეს ${stats.approvedToday} · ამ კვირაში ${stats.approvedWeek}`,
            `Today ${stats.approvedToday} · This week ${stats.approvedWeek}`
          )}
        />
        <StatTile
          label={t("დადასტურებული ამ თვეში", "Approved this month")}
          value={thisMonth ?? 0}
          note={<Trend current={thisMonth ?? 0} previous={lastMonth ?? 0} />}
        />
        <Link
          to="/admin/verification"
          className="rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t("კლიენტების დადასტურებაზე გადასვლა", "Go to client verification")}
        >
          <StatTile
            label={t("ელოდება შემოწმებას", "Pending verification")}
            value={stats.pending}
            icon={STATUS_META.pending.icon}
            tone={STATUS_META.pending.text}
            note={
              <span className="inline-flex items-center gap-1">
                {t("შემოწმება", "Review now")} <ArrowRight className="size-3" />
              </span>
            }
            highlight={stats.pending > 0}
          />
        </Link>
        <StatTile
          label={t("დადასტურების მაჩვენებელი", "Approval rate")}
          value={rate(stats.approvalRate)}
          note={t(
            `${stats.rejected} უარყოფილი · ${stats.totalSubmissions} განაცხადი სულ`,
            `${stats.rejected} rejected · ${stats.totalSubmissions} submissions total`
          )}
        />
      </div>

      <SubmissionChartCard employeeId={null} title={t("კომპანიის კლიენტების მოზიდვა", "Company client acquisition")} />
        </>
      )}

      {monthlyMissing ? null : monthly.error ? (
        <ErrorState error={monthly.error} onRetry={() => void monthly.refetch()} />
      ) : monthly.isPending ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={t("თანამშრომლები (ამ თვეში)", "Employees tracked")} value={thisMonthTargets.length} icon={Target} />
            <StatTile
              label={t("მიზანი შესრულებულია", "Target achieved")}
              value={targetsMet}
              icon={CheckCircle2}
              tone="text-emerald-600"
            />
            <StatTile
              label={t("მიზანს ქვემოთ", "Below target")}
              value={thisMonthTargets.length - targetsMet}
              icon={Hourglass}
              tone="text-amber-600"
            />
            <StatTile
              label={t("დარჩენილი კლიენტები (ჯამი)", "Clients still needed")}
              value={thisMonthTargets.reduce((sum, m) => sum + m.remaining_clients, 0)}
            />
          </div>
          <MonthlyTargetsCard rows={thisMonthTargets} people={profiles.data ?? []} />
        </>
      )}

      {submissionsMissing ? null : (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <AdminCard
          title={t("ლიდერბორდი", "Leaderboard")}
          description={t("რეიტინგი დადასტურებული კლიენტების მიხედვით", "Ranked by approved clients")}
        >
          {top.length && top[0].approved > 0 ? (
            <ol className="divide-y">
              {top.map((row, i) => (
                <li key={row.employee_id}>
                  <Link
                    to={`/admin/analytics/${row.employee_id}`}
                    className="flex items-center gap-3 px-5 py-3 outline-none hover:bg-secondary/50 focus-visible:bg-secondary/50 sm:px-6"
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                        i === 0 ? "bg-lumen-soft text-lumen-strong ring-1 ring-lumen/40" : "bg-secondary"
                      )}
                    >
                      {i === 0 ? <Trophy className="size-3.5" /> : i + 1}
                    </span>
                    <UserAvatar profile={row} className="size-8" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{row.full_name || row.email || unnamed}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.role === "intern" ? t("სტაჟიორი", "Intern") : row.role === "staff" ? t("თანამშრომელი", "Staff") : null}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{row.approved}</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">
              {t("დადასტურებული კლიენტები ჯერ არ არის.", "No approved clients yet.")}
            </p>
          )}
        </AdminCard>

        <AdminCard
          title={t("ინდივიდუალური შედეგები", "Individual performance")}
          description={t("აირჩიეთ თანამშრომელი დეტალური ანალიტიკისთვის", "Select a person for detailed analytics")}
        >
          {!stats.ranked.length ? (
            <EmptyState
              className="m-5"
              icon={Users}
              title={t("თანამშრომლები ჯერ არ არის", "No staff or interns yet")}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-2 pl-5 font-medium sm:pl-6">#</th>
                    <th className="px-2 py-2 font-medium">{t("სახელი", "Name")}</th>
                    <th className="px-2 py-2 text-right font-medium">{t("დადასტ.", "Approved")}</th>
                    <th className="px-2 py-2 text-right font-medium">{t("მოლოდინში", "Pending")}</th>
                    <th className="px-2 py-2 text-right font-medium">{t("უარყ.", "Rejected")}</th>
                    <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">{t("ამ თვეში", "Month")}</th>
                    <th className="py-2 pr-5 pl-2 text-right font-medium sm:pr-6">{t("მაჩვ.", "Rate")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {stats.ranked.map((row, i) => (
                    <tr key={row.employee_id} className="hover:bg-secondary/40">
                      <td className="py-2.5 pr-2 pl-5 text-muted-foreground tabular-nums sm:pl-6">{i + 1}</td>
                      <td className="max-w-0 px-2 py-2.5">
                        <Link
                          to={`/admin/analytics/${row.employee_id}`}
                          className="flex min-w-32 items-center gap-2 font-medium hover:underline"
                        >
                          <UserAvatar profile={row} className="size-6" />
                          <span className="truncate">{row.full_name || row.email || unnamed}</span>
                        </Link>
                      </td>
                      <td className="px-2 py-2.5 text-right font-semibold tabular-nums">{row.approved}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{row.pending}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{row.rejected}</td>
                      <td className="hidden px-2 py-2.5 text-right tabular-nums sm:table-cell">{row.approved_this_month}</td>
                      <td className="py-2.5 pr-5 pl-2 text-right tabular-nums sm:pr-6">{rate(row.approval_rate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>
      </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <AdminCard
          title={t("ახალი წევრები", "New members")}
          description={t(`Google-ით რეგისტრაციები, ბოლო ${MONTHS_SHOWN} თვე`, `Google sign-ups, last ${MONTHS_SHOWN} months`)}
        >
          <MonthlyColumns data={stats.signupMonths} unit={t("რეგისტრაცია", "sign-ups")} />
        </AdminCard>
        <AdminCard
          title={t("გუნდის შემადგენლობა", "Team breakdown")}
          description={t(
            `${stats.registered} დარეგისტრირებული · ${stats.members} წევრი · ${stats.roleCounts.pending} ელოდება დადასტურებას`,
            `${stats.registered} registered users · ${stats.members} members · ${stats.roleCounts.pending} awaiting approval`
          )}
        >
          <BarList
            rows={ROLE_ROWS.map(({ role, label }) => ({ key: role, label: t(...label), value: stats.roleCounts[role] }))}
          />
        </AdminCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AdminCard
          title={t("სტაჟირებები", "Internships")}
          description={t(`${INTERN_DAYS}-დღიანი სტაჟირებები: მიმდინარე, გადაწყვეტილების მოლოდინში და ისტორია`, `${INTERN_DAYS}-day internships: running, awaiting a decision and history`)}
        >
          {internshipsMissing ? (
            // No internship history in the database yet: count from the intern profiles.
            <div className="grid grid-cols-2 gap-3 p-5 sm:p-6">
              <StatTile
                label={t("მიმდინარე", "In progress")}
                value={stats.internActive}
                note={t(
                  `${stats.internActiveWithClient} უკვე მოიყვანა კლიენტი`,
                  `${stats.internActiveWithClient} already brought in a client`
                )}
              />
              <Link to="/admin/interns" className="rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <StatTile
                  label={t("ვადა გავიდა", "Time is up")}
                  value={stats.internEnded}
                  icon={stats.internEnded ? AlertTriangle : undefined}
                  tone="text-amber-600"
                  note={stats.internEnded ? t("მიიღეთ გადაწყვეტილება", "Please decide") : t("არაფერი ელოდება", "Nothing waiting")}
                  highlight={stats.internEnded > 0}
                />
              </Link>
            </div>
          ) : internships.error ? (
            <ErrorState className="m-5 border-0" error={internships.error} onRetry={() => void internships.refetch()} />
          ) : (
            <div className="grid grid-cols-2 gap-3 p-5 sm:p-6">
              <StatTile
                label={t("მიმდინარე", "In progress")}
                value={internships.isPending ? "–" : internCount("active")}
                note={t(
                  `${stats.internActiveWithClient} უკვე მოიყვანა კლიენტი`,
                  `${stats.internActiveWithClient} already brought in a client`
                )}
              />
              <Link to="/admin/interns" className="rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <StatTile
                  label={t("ელოდება გადაწყვეტილებას", "Awaiting decision")}
                  value={internships.isPending ? "–" : awaiting}
                  icon={awaiting ? AlertTriangle : undefined}
                  tone="text-amber-600"
                  note={awaiting ? t("ვადა გავიდა — მიიღეთ გადაწყვეტილება", "Overdue — please decide") : t("არაფერი ელოდება", "Nothing waiting")}
                  highlight={awaiting > 0}
                />
              </Link>
              <StatTile label={t("დადასტურდა (თანამშრომელი)", "Approved (now staff)")} value={internships.isPending ? "–" : internCount("approved")} />
              <StatTile label={t("უარყოფილი", "Rejected")} value={internships.isPending ? "–" : internCount("rejected")} />
            </div>
          )}
        </AdminCard>

        <AdminCard title={t("კონტენტი", "Content")} description={t("რას ხედავს გუნდი პლატფორმაზე", "What the team sees on the platform")}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 p-5 text-sm sm:p-6">
            <div>
              <dt className="text-xs text-muted-foreground">{t("შეტყობინებების შაბლონები", "Message templates")}</dt>
              <dd className="text-xl font-semibold tabular-nums">{templates.data?.length ?? 0}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("კატეგორიები", "Categories")}</dt>
              <dd className="text-xl font-semibold tabular-nums">{categories.data?.length ?? 0}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("ფასების პაკეტები", "Pricing packages")}</dt>
              <dd className="text-xl font-semibold tabular-nums">{packages.data?.length ?? 0}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("გადახდის ვარიანტები", "Payment options")}</dt>
              <dd className="text-xl font-semibold tabular-nums">{paymentOptions.data?.length ?? 0}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-xs text-muted-foreground">{t("ყველაზე პოპულარული პაკეტი", "Most popular package")}</dt>
              <dd className="font-semibold">
                {stats.featured
                  ? `${localizePackage(stats.featured, lang).name} · ${formatPrice(stats.featured.price, stats.featured.currency)}`
                  : t("არ არის მონიშნული", "None selected")}
              </dd>
            </div>
          </dl>
        </AdminCard>
      </div>

      {emailsMissing ? null : (
      <AdminCard
        title={t("ავტომატური ელფოსტა", "Automated email")}
        description={t(
          `„გაიგზავნა“ = მიმწოდებელმა მიიღო. ბოლო ${MONTHS_SHOWN} თვე.`,
          `"Sent" = accepted by the email provider. Last ${MONTHS_SHOWN} months.`
        )}
        actions={
          <Link to="/admin/emails" className="inline-flex items-center gap-1 text-sm font-medium text-lumen-strong hover:underline">
            {t("მართვა", "Manage")} <ArrowRight className="size-3.5" />
          </Link>
        }
      >
        {emailSeries.error ? (
          <ErrorState className="m-5 border-0" error={emailSeries.error} onRetry={() => void emailSeries.refetch()} />
        ) : emailSeries.isPending ? (
          <Skeleton className="m-5 h-40 rounded-xl" />
        ) : (
          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,16rem)_1fr]">
            <dl className="grid grid-cols-3 gap-3 text-sm lg:grid-cols-1">
              <div>
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Mail className="size-3.5 text-emerald-600" />
                  {t("გაიგზავნა ამ თვეში", "Sent this month")}
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">{emailNow?.sent ?? 0}</dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <AlertTriangle className="size-3.5 text-destructive" />
                  {t("ვერ გაიგზავნა", "Failed")}
                </dt>
                <dd className={cn("text-2xl font-semibold tabular-nums", emailTotals.failed > 0 && "text-destructive")}>
                  {emailTotals.failed}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Hourglass className="size-3.5 text-amber-600" />
                  {t("რიგში", "Pending")}
                </dt>
                <dd className="text-2xl font-semibold tabular-nums">{emailTotals.pending}</dd>
              </div>
            </dl>
            <MonthlyColumns
              data={emailMonths.map((m) => {
                const [year, month] = m.month_start.split("-").map(Number)
                return { key: m.month_start, year, month: month - 1, value: m.sent }
              })}
              unit={t("გაგზავნილი ელფოსტა", "emails sent")}
            />
          </div>
        )}
      </AdminCard>
      )}
    </div>
  )
}
