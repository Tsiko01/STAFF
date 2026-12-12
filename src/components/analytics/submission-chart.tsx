import { useState } from "react"
import { Loader2 } from "lucide-react"

import { AdminCard } from "@/components/admin/admin-ui"
import { STATUS_META, STATUS_ORDER } from "@/lib/submission-status"
import { ErrorState } from "@/components/common/states"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useSubmissionSeries } from "@/lib/data"
import { EN_MONTHS, KA_MONTHS, formatDay, parseDay } from "@/lib/format"
import { useLang, useT, type Lang, type Text } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import type { SeriesGranularity, SeriesPoint, SubmissionStatus } from "@/types/database"

const RANGES: { value: SeriesGranularity; label: Text; points: number; span: Text }[] = [
  { value: "day", label: ["დღეები", "Daily"], points: 14, span: ["ბოლო 14 დღე", "Last 14 days"] },
  { value: "week", label: ["კვირები", "Weekly"], points: 12, span: ["ბოლო 12 კვირა", "Last 12 weeks"] },
  { value: "month", label: ["თვეები", "Monthly"], points: 12, span: ["ბოლო 12 თვე", "Last 12 months"] },
]

// Stacked from the baseline up: approved, pending, rejected.
const STACK: SubmissionStatus[] = ["approved", "pending", "rejected"]

function axisLabel(point: SeriesPoint, granularity: SeriesGranularity, lang: Lang) {
  const d = parseDay(point.bucket_start)
  const months = lang === "en" ? EN_MONTHS : KA_MONTHS
  if (granularity === "month") return months[d.getMonth()]
  return `${d.getDate()} ${months[d.getMonth()]}`
}

function bucketTitle(point: SeriesPoint, granularity: SeriesGranularity, lang: Lang) {
  const d = parseDay(point.bucket_start)
  if (granularity === "month") {
    return lang === "en" ? `${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}` : `${KA_MONTHS[d.getMonth()]}. ${d.getFullYear()}`
  }
  if (granularity === "week") return lang === "en" ? `Week of ${formatDay(point.bucket_start)}` : `კვირა ${formatDay(point.bucket_start)}-დან`
  return formatDay(point.bucket_start)
}

/** Stacked columns: one per bucket, segments by status, hover/focus for exact numbers. */
export function SubmissionColumns({ data, granularity }: { data: SeriesPoint[]; granularity: SeriesGranularity }) {
  const t = useT()
  const lang = useLang()
  const totals = data.map((d) => d.approved + d.pending + d.rejected)
  const max = Math.max(1, ...totals)
  // Thin out x labels when there are many buckets.
  const every = data.length > 12 ? 2 : 1

  return (
    <div className="px-5 pt-7 pb-4 sm:px-6">
      <div className="relative h-52">
        <div className="absolute inset-x-0 top-1/2 border-t border-border/60" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 border-t border-border" aria-hidden="true" />
        <span className="absolute -top-5 left-0 text-[0.68rem] text-muted-foreground tabular-nums">{max}</span>
        <div className="relative flex h-full items-end gap-[2px]">
          {data.map((d, i) => {
            const total = totals[i]
            const title = bucketTitle(d, granularity, lang)
            return (
              <Tooltip key={d.bucket_start}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-md outline-none hover:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`${title}: ${STACK.map((s) => `${t(...STATUS_META[s].label)} ${d[s]}`).join(", ")}`}
                  >
                    {i === data.length - 1 && d.approved > 0 ? (
                      <span className="mb-1 text-xs font-semibold tabular-nums">{d.approved}</span>
                    ) : null}
                    <span
                      data-chart-bar
                      className="flex w-full max-w-7 flex-col-reverse gap-[2px] transition-opacity group-hover:opacity-85"
                      style={{ height: `${(total / max) * 100}%`, ["--bar-i" as string]: i }}
                    >
                      {STACK.filter((s) => d[s] > 0).map((s, idx, visible) => (
                        <span
                          key={s}
                          className={cn(
                            "w-full",
                            STATUS_META[s].swatch,
                            idx === visible.length - 1 && "rounded-t-[4px]"
                          )}
                          style={{ flexGrow: d[s], flexBasis: 0, minHeight: 3 }}
                        />
                      ))}
                    </span>
                  </button>
                </TooltipTrigger>
                <TooltipContent className="grid gap-1">
                  <span className="font-semibold">{title}</span>
                  {STACK.map((s) => (
                    <span key={s} className="flex items-center gap-1.5">
                      <span className={cn("size-2 rounded-full", STATUS_META[s].swatch)} />
                      {t(...STATUS_META[s].label)}: <span className="font-semibold tabular-nums">{d[s]}</span>
                    </span>
                  ))}
                </TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      </div>
      <div className="mt-2 flex gap-[2px]" aria-hidden="true">
        {data.map((d, i) => (
          <span key={d.bucket_start} className="min-w-0 flex-1 truncate text-center text-[0.7rem] text-muted-foreground">
            {(data.length - 1 - i) % every === 0 ? axisLabel(d, granularity, lang) : ""}
          </span>
        ))}
      </div>

      {/* Same numbers as a table, for screen readers. sr-only sits on a wrapper:
          a <table> ignores the 1px width and would widen the page on phones. */}
      <div className="sr-only">
        <table>
        <caption>{t("კლიენტები სტატუსის მიხედვით", "Clients by status")}</caption>
        <thead>
          <tr>
            <th>{t("პერიოდი", "Period")}</th>
            {STACK.map((s) => (
              <th key={s}>{t(...STATUS_META[s].label)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.bucket_start}>
              <td>{bucketTitle(d, granularity, lang)}</td>
              {STACK.map((s) => (
                <td key={s}>{d[s]}</td>
              ))}
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </div>
  )
}

/**
 * Client acquisition chart with Daily / Weekly / Monthly filters. Buckets come
 * from the database (client_submission_series), by referral date.
 * `employeeId` null = whole company (admins only).
 */
export function SubmissionChartCard({
  employeeId,
  title,
  className,
}: {
  employeeId: string | null
  title?: string
  className?: string
}) {
  const t = useT()
  const [granularity, setGranularity] = useState<SeriesGranularity>("day")
  const range = RANGES.find((r) => r.value === granularity)!
  const series = useSubmissionSeries(employeeId, granularity, range.points)
  const data = series.data ?? []
  const periodTotals = STATUS_ORDER.map((s) => ({ status: s, value: data.reduce((sum, d) => sum + d[s], 0) }))

  return (
    <AdminCard
      className={className}
      title={title ?? t("კლიენტების მოზიდვის დინამიკა", "Client acquisition performance")}
      description={t(...range.span)}
      actions={
        <div role="radiogroup" aria-label={t("პერიოდი", "Period")} className="inline-flex rounded-lg bg-secondary p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.value}
              type="button"
              role="radio"
              aria-checked={granularity === r.value}
              onClick={() => setGranularity(r.value)}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                granularity === r.value && "bg-card text-foreground shadow-sm ring-1 ring-border"
              )}
            >
              {t(...r.label)}
            </button>
          ))}
          {series.isFetching && !series.isPending ? (
            <Loader2 className="mx-1.5 size-3.5 animate-spin self-center text-muted-foreground" aria-hidden="true" />
          ) : null}
        </div>
      }
    >
      {series.error ? (
        <ErrorState className="m-5 border-0" error={series.error} onRetry={() => void series.refetch()} />
      ) : series.isPending ? (
        <div className="p-6">
          <Skeleton className="h-52 rounded-xl" />
        </div>
      ) : (
        <>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 px-5 pt-4 text-xs sm:px-6" aria-label={t("ლეგენდა", "Legend")}>
            {periodTotals.map(({ status, value }) => {
              const meta = STATUS_META[status]
              const Icon = meta.icon
              return (
                <li key={status} className="flex items-center gap-1.5">
                  <span className={cn("size-2.5 rounded-[3px]", meta.swatch)} aria-hidden="true" />
                  <Icon className={cn("size-3.5", meta.text)} aria-hidden="true" />
                  <span className="text-muted-foreground">{t(...meta.label)}</span>
                  <span className="font-semibold tabular-nums">{value}</span>
                </li>
              )
            })}
          </ul>
          <SubmissionColumns data={data} granularity={granularity} />
        </>
      )}
    </AdminCard>
  )
}
