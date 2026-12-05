import { ArrowLeft, Inbox, Medal, UserX } from "lucide-react"
import { Link, useParams } from "react-router"

import { PerformanceOverview } from "@/components/analytics/performance-overview"
import { SubmissionChartCard } from "@/components/analytics/submission-chart"
import { SubmissionList } from "@/components/clients/submission-list"
import { SectionHeading } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useClientSubmissions, useEmployeePerformance } from "@/lib/data"
import { formatDate } from "@/lib/format"
import { useT, type Text } from "@/lib/i18n"
import type { AppRole } from "@/types/database"

const ROLE_LABEL: Record<AppRole, Text> = {
  admin: ["ადმინი", "Admin"],
  staff: ["თანამშრომელი", "Staff"],
  intern: ["სტაჟიორი", "Intern"],
  pending: ["წვდომის გარეშე", "No access"],
}

/** One employee's or intern's full performance profile (admins only — route + RLS). */
export function AdminEmployeePage() {
  const { employeeId = "" } = useParams()
  const t = useT()
  const performance = useEmployeePerformance()
  const submissions = useClientSubmissions({ employeeId })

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
