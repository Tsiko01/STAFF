import { useMemo } from "react"
import { Hourglass, TrendingDown, TrendingUp, Trophy } from "lucide-react"

import { AdminCard } from "@/components/admin/admin-ui"
import { ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  useCategories,
  useInternClients,
  usePackages,
  usePaymentOptions,
  useProfiles,
  useTemplates,
} from "@/lib/data"
import { formatPrice, monthName } from "@/lib/format"
import { useLang, useT, type Text } from "@/lib/i18n"
import { localizePackage } from "@/lib/localize"
import { internshipStatus } from "@/lib/internship"
import { cn } from "@/lib/utils"
import type { AppRole } from "@/types/database"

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

function StatTile({
  label,
  value,
  note,
  highlight,
}: {
  label: string
  value: React.ReactNode
  note?: React.ReactNode
  highlight?: boolean
}) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4 sm:p-5", highlight && "border-lumen/60 bg-lumen-soft/60")}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-4xl leading-none tracking-tight tabular-nums">{value}</p>
      {note ? <div className="mt-2 text-xs text-muted-foreground">{note}</div> : null}
    </div>
  )
}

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

export function AdminAnalyticsPage() {
  const profiles = useProfiles()
  const clients = useInternClients()
  const templates = useTemplates()
  const categories = useCategories()
  const packages = usePackages()
  const paymentOptions = usePaymentOptions()
  const t = useT()
  const lang = useLang()

  const stats = useMemo(() => {
    const people = profiles.data ?? []
    const allClients = clients.data ?? []
    const byId = new Map(people.map((p) => [p.id, p]))

    const roleCounts: Record<AppRole, number> = { admin: 0, staff: 0, intern: 0, pending: 0 }
    for (const p of people) roleCounts[p.role] += 1

    const clientMonths = countByMonth(allClients.map((c) => c.created_at))
    const signupMonths = countByMonth(people.map((p) => p.created_at))

    // Clients per person (anyone who ever logged one, even after leaving the intern role).
    const perPerson = new Map<string, number>()
    for (const c of allClients) perPerson.set(c.intern_id, (perPerson.get(c.intern_id) ?? 0) + 1)
    const leaderboard = [...perPerson.entries()]
      .map(([id, count]) => ({ profile: byId.get(id), id, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    const internStatuses = people
      .filter((p) => p.role === "intern")
      .map((p) => internshipStatus(p, allClients))
      .filter((s) => s !== null)
    const internActive = internStatuses.filter((s) => !s.expired)
    const internExpired = internStatuses.filter((s) => s.expired)

    const featured = (packages.data ?? []).find((p) => p.is_featured)

    return {
      roleCounts,
      members: roleCounts.admin + roleCounts.staff + roleCounts.intern,
      totalClients: allClients.length,
      clientMonths,
      signupMonths,
      leaderboard,
      internActive: internActive.length,
      internActiveWithClient: internActive.filter((s) => s.qualified).length,
      internAwaiting: internExpired.length,
      internAwaitingQualified: internExpired.filter((s) => s.qualified).length,
      featured,
    }
  }, [profiles.data, clients.data, packages.data])

  const queries = [profiles, clients, templates, categories, packages, paymentOptions]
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
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-72 rounded-2xl" />
        </div>
      </div>
    )
  }

  const thisMonth = stats.clientMonths[stats.clientMonths.length - 1].value
  const lastMonth = stats.clientMonths[stats.clientMonths.length - 2].value

  return (
    <div className="space-y-6">
      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={t("გუნდის წევრები", "Team members")}
          value={stats.members}
          note={t(
            `${stats.roleCounts.admin} ადმინი · ${stats.roleCounts.staff} თანამშრომელი · ${stats.roleCounts.intern} სტაჟიორი`,
            `${stats.roleCounts.admin} admin · ${stats.roleCounts.staff} staff · ${stats.roleCounts.intern} intern`
          )}
        />
        <StatTile
          label={t("მოყვანილი კლიენტები (სულ)", "Clients brought in (total)")}
          value={stats.totalClients}
        />
        <StatTile
          label={t("კლიენტები ამ თვეში", "Clients this month")}
          value={thisMonth}
          note={<Trend current={thisMonth} previous={lastMonth} />}
        />
        <StatTile
          label={t("ელოდება დადასტურებას", "Awaiting approval")}
          value={stats.roleCounts.pending + stats.internAwaiting}
          note={t(
            `${stats.roleCounts.pending} ახალი რეგისტრაცია · ${stats.internAwaiting} სტაჟიორი`,
            `${stats.roleCounts.pending} new sign-up${stats.roleCounts.pending === 1 ? "" : "s"} · ${stats.internAwaiting} intern${stats.internAwaiting === 1 ? "" : "s"}`
          )}
          highlight={stats.roleCounts.pending + stats.internAwaiting > 0}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AdminCard
          title={t("მოყვანილი კლიენტები", "Clients brought in")}
          description={t(`ბოლო ${MONTHS_SHOWN} თვე`, `Last ${MONTHS_SHOWN} months`)}
        >
          <MonthlyColumns data={stats.clientMonths} unit={t("კლიენტი", "clients")} />
        </AdminCard>
        <AdminCard
          title={t("ახალი წევრები", "New members")}
          description={t(`Google-ით რეგისტრაციები, ბოლო ${MONTHS_SHOWN} თვე`, `Google sign-ups, last ${MONTHS_SHOWN} months`)}
        >
          <MonthlyColumns data={stats.signupMonths} unit={t("რეგისტრაცია", "sign-ups")} />
        </AdminCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AdminCard
          title={t("საუკეთესო შედეგები", "Top performers")}
          description={t("ვინ მოიყვანა ყველაზე მეტი კლიენტი", "Who brought in the most clients")}
        >
          {stats.leaderboard.length ? (
            <ol className="divide-y">
              {stats.leaderboard.map((row, i) => (
                <li key={row.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                      i === 0 ? "bg-lumen-soft text-lumen-strong ring-1 ring-lumen/40" : "bg-secondary"
                    )}
                  >
                    {i === 0 ? <Trophy className="size-3.5" /> : i + 1}
                  </span>
                  <UserAvatar profile={row.profile ?? null} className="size-8" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {row.profile?.full_name || row.profile?.email || t("წაშლილი წევრი", "Deleted member")}
                    </p>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">{row.count}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">{t("კლიენტები ჯერ არ დაფიქსირებულა.", "No clients recorded yet.")}</p>
          )}
        </AdminCard>

        <AdminCard title={t("გუნდის შემადგენლობა", "Team breakdown")} description={t("წევრები როლების მიხედვით", "Members by role")}>
          <BarList
            rows={ROLE_ROWS.map(({ role, label }) => ({ key: role, label: t(...label), value: stats.roleCounts[role] }))}
          />
        </AdminCard>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AdminCard title={t("სტაჟირებები", "Internships")} description={t("7-დღიანი გამოსაცდელი ვადის მდგომარეობა", "Status of the 7-day trials")}>
          <div className="grid grid-cols-2 gap-3 p-5 sm:p-6">
            <StatTile
              label={t("მიმდინარე", "In progress")}
              value={stats.internActive}
              note={t(
                `${stats.internActiveWithClient} უკვე მოიყვანა კლიენტი`,
                `${stats.internActiveWithClient} already brought in a client`
              )}
            />
            <StatTile
              label={t("ვადა ამოიწურა", "Ended")}
              value={stats.internAwaiting}
              note={
                stats.internAwaiting ? (
                  <span className="inline-flex items-center gap-1">
                    <Hourglass className="size-3" />
                    {stats.internAwaitingQualified} {t("აკმაყოფილებს პირობას", "meet the requirement")}
                  </span>
                ) : (
                  t("გადაწყვეტილება არ არის საჭირო", "No decision needed")
                )
              }
              highlight={stats.internAwaiting > 0}
            />
          </div>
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
    </div>
  )
}
