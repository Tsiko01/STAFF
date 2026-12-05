import { CalendarDays, CheckCircle2, Clock3, XCircle } from "lucide-react"

import { StatTile } from "@/components/analytics/stat-tile"
import { STATUS_META } from "@/lib/submission-status"
import { useT } from "@/lib/i18n"
import type { EmployeePerformance } from "@/types/database"

const EMPTY: Omit<EmployeePerformance, "employee_id" | "full_name" | "email" | "avatar_url" | "role"> = {
  total_submissions: 0,
  approved: 0,
  pending: 0,
  rejected: 0,
  approved_today: 0,
  approved_this_week: 0,
  approved_this_month: 0,
  submitted_this_month: 0,
  approval_rate: null,
  rejection_rate: null,
  last_submitted_at: null,
  last_approved_at: null,
}

function percent(value: number | null) {
  return value === null ? "–" : `${Number.isInteger(value) ? value : value.toFixed(1)}%`
}

/** Headline numbers for one person. Every value comes from public.employee_performance. */
export function PerformanceOverview({ perf }: { perf: EmployeePerformance | undefined }) {
  const t = useT()
  const p = perf ?? EMPTY

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label={t("დადასტურებული კლიენტები", "Total approved clients")}
          value={p.approved}
          icon={CheckCircle2}
          tone={STATUS_META.approved.text}
          note={t("ყველა დროის", "All time")}
        />
        <StatTile
          label={t("ელოდება შემოწმებას", "Pending verification")}
          value={p.pending}
          icon={Clock3}
          tone={STATUS_META.pending.text}
          note={t("ჯერ არ ითვლება შედეგებში", "Not counted until approved")}
          highlight={p.pending > 0}
        />
        <StatTile
          label={t("უარყოფილი", "Rejected clients")}
          value={p.rejected}
          icon={XCircle}
          tone={STATUS_META.rejected.text}
        />
        <StatTile
          label={t("ამ თვეში", "This month")}
          value={p.approved_this_month}
          icon={CalendarDays}
          note={t(`${p.submitted_this_month} გაგზავნილი ამ თვეში`, `${p.submitted_this_month} submitted this month`)}
        />
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-5">
        {[
          { label: t("დღეს", "Today"), value: p.approved_today },
          { label: t("ამ კვირაში", "This week"), value: p.approved_this_week },
          { label: t("სულ გაგზავნილი", "Total submitted"), value: p.total_submissions },
          { label: t("დადასტურების მაჩვენებელი", "Approval rate"), value: percent(p.approval_rate) },
          { label: t("უარყოფის მაჩვენებელი", "Rejection rate"), value: percent(p.rejection_rate) },
        ].map((item, i) => (
          <div key={item.label} className={i === 4 ? "col-span-2 bg-card px-4 py-3 sm:col-span-1" : "bg-card px-4 py-3"}>
            <dt className="truncate text-xs text-muted-foreground">{item.label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">
        {t(
          "„დღეს“, „ამ კვირაში“ და „ამ თვეში“ ითვლის დადასტურებულ კლიენტებს მოყვანის თარიღით (საქართველოს დროით). მაჩვენებლები ეფუძნება განხილულ განაცხადებს.",
          "Today, this week and this month count approved clients by referral date (Georgian time). Rates are based on reviewed submissions."
        )}
      </p>
    </div>
  )
}
