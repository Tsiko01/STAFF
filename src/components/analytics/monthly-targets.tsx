import { CheckCircle2, Clock, Hourglass, Mail, Target, XCircle } from "lucide-react"
import { Link } from "react-router"

import { AdminCard } from "@/components/admin/admin-ui"
import { EmptyState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { daysLeftInMonth, monthLabel } from "@/lib/automation"
import { formatDate } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { MONTHLY_CLIENT_TARGET } from "@/lib/internship"
import { cn } from "@/lib/utils"
import type { EmployeeMonthlyPerformance, MonthlyTargetStatus, Profile } from "@/types/database"

export function TargetProgressBar({ approved, target }: { approved: number; target: number }) {
  const pct = Math.min(100, (approved / Math.max(1, target)) * 100)
  return (
    <span className="block h-2 w-full rounded-full bg-secondary" aria-hidden="true">
      <span
        className={cn("block h-full rounded-full", approved >= target ? "bg-emerald-600" : "bg-lumen-strong")}
        style={{ width: `${pct}%`, minWidth: approved ? 6 : 0 }}
      />
    </span>
  )
}

export function MonthStatusBadge({ status }: { status: MonthlyTargetStatus }) {
  const t = useT()
  if (status === "achieved")
    return (
      <Badge variant="outline" className="gap-1 border-emerald-600/30 bg-emerald-50 text-emerald-800">
        <CheckCircle2 />
        {t("შესრულდა", "Achieved")}
      </Badge>
    )
  if (status === "missed")
    return (
      <Badge variant="outline" className="gap-1 border-destructive/30 bg-destructive/5 text-destructive">
        <XCircle />
        {t("ვერ შესრულდა", "Missed")}
      </Badge>
    )
  return (
    <Badge variant="outline" className="gap-1 border-lumen/50 bg-lumen-soft text-lumen-strong">
      <Hourglass />
      {t("მიმდინარე", "In progress")}
    </Badge>
  )
}

type PersonInfo = Pick<Profile, "id" | "full_name" | "email" | "avatar_url">

/** Current calendar month: every employee against the monthly target. */
export function MonthlyTargetsCard({ rows, people }: { rows: EmployeeMonthlyPerformance[]; people: PersonInfo[] }) {
  const t = useT()
  const byId = new Map(people.map((p) => [p.id, p]))
  const name = (r: EmployeeMonthlyPerformance) => byId.get(r.employee_id)?.full_name || byId.get(r.employee_id)?.email || "—"
  const sorted = [...rows].sort(
    (a, b) =>
      Number(a.status === "achieved") - Number(b.status === "achieved") ||
      a.qualified_clients - b.qualified_clients ||
      name(a).localeCompare(name(b))
  )
  const met = rows.filter((r) => r.status === "achieved").length
  const first = rows[0]
  const daysLeft = first ? daysLeftInMonth(first.month_start) : 0

  return (
    <AdminCard
      title={t("თვის გეგმა", "Monthly targets")}
      description={
        first
          ? t(
              `${monthLabel(first.month_start)} · ყოველ თანამშრომელს ${MONTHLY_CLIENT_TARGET} დადასტურებული კლიენტი · დარჩა ${daysLeft} დღე · ${met}/${rows.length} შეასრულა`,
              `${monthLabel(first.month_start)} · ${MONTHLY_CLIENT_TARGET} approved clients per employee · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left · ${met}/${rows.length} reached`
            )
          : t(`${MONTHLY_CLIENT_TARGET} დადასტურებული კლიენტი თვეში`, `${MONTHLY_CLIENT_TARGET} approved clients per month`)
      }
    >
      {!sorted.length ? (
        <EmptyState
          className="m-5"
          icon={Target}
          title={t("თანამშრომლები ჯერ არ არის", "No employees yet")}
          description={t(
            "თვის ათვლა იწყება, როგორც კი ვინმე თანამშრომელი გახდება.",
            "Monthly tracking starts as soon as someone becomes staff."
          )}
        />
      ) : (
        <ul className="divide-y">
          {sorted.map((row) => {
            const person = byId.get(row.employee_id) ?? null
            return (
              <li key={row.id}>
                <Link
                  to={`/admin/analytics/${row.employee_id}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 outline-none hover:bg-secondary/50 focus-visible:bg-secondary/50 sm:grid-cols-[minmax(0,12rem)_1fr_auto] sm:px-6"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <UserAvatar profile={person} className="size-7" />
                    <span className="truncate text-sm font-medium">{name(row)}</span>
                  </span>
                  <span className="col-span-2 row-start-2 flex items-center gap-3 sm:col-span-1 sm:row-start-auto">
                    <TargetProgressBar approved={row.qualified_clients} target={row.target} />
                    <span className="shrink-0 text-sm font-semibold tabular-nums">
                      {row.qualified_clients}/{row.target}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {row.status === "achieved" ? (
                      <MonthStatusBadge status="achieved" />
                    ) : (
                      <span className="tabular-nums">{t(`აკლია ${row.remaining_clients}`, `${row.remaining_clients} to go`)}</span>
                    )}
                    {row.status === "in_progress" && row.next_reminder_at ? (
                      <span
                        className="inline-flex items-center gap-1 tabular-nums"
                        title={t("შემდეგი შეხსენება", "Next reminder")}
                      >
                        <Clock className="size-3" />
                        {formatDate(row.next_reminder_at, { withTime: true })}
                      </span>
                    ) : null}
                    <span className="inline-flex items-center gap-1 tabular-nums" title={t("ამ თვეში შექმნილი შეხსენებები (მიწოდება — „ელფოსტა“ ჩანართში)", "Reminders created this month (delivery: Emails tab)")}>
                      <Mail className="size-3" />
                      {row.reminders_sent}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </AdminCard>
  )
}
