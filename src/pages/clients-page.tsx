import { useState } from "react"
import { Inbox } from "lucide-react"
import { Navigate } from "react-router"

import { STATUS_META, STATUS_ORDER } from "@/lib/submission-status"
import { SubmissionList } from "@/components/clients/submission-list"
import { SubmitClientForm } from "@/components/clients/submit-client-form"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Skeleton } from "@/components/ui/skeleton"
import { useClientSubmissions } from "@/lib/data"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"
import type { SubmissionStatus } from "@/types/database"

type Filter = SubmissionStatus | "all"

/** "Register a new client" plus the person's full submission history. */
export function ClientsPage() {
  const { profile, isAdmin } = useAuth()
  const t = useT()
  const submissions = useClientSubmissions({ enabled: !isAdmin })
  const [filter, setFilter] = useState<Filter>("all")

  if (isAdmin) return <Navigate to="/admin/verification" replace />
  if (!profile) return null

  const mine = (submissions.data ?? []).filter((s) => s.employee_id === profile.id)
  const counts = Object.fromEntries(STATUS_ORDER.map((s) => [s, mine.filter((x) => x.status === s).length])) as Record<
    SubmissionStatus,
    number
  >
  const shown = filter === "all" ? mine : mine.filter((s) => s.status === filter)

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: t("ყველა", "All"), count: mine.length },
    ...STATUS_ORDER.map((s) => ({ value: s as Filter, label: t(...STATUS_META[s].label), count: counts[s] })),
  ]

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("კლიენტები", "Clients")}
        title={t("ახალი კლიენტის რეგისტრაცია", "Register a new client")}
        description={t(
          "მოიყვანეთ კლიენტი? დაარეგისტრირეთ აქ. ადმინისტრატორი შეამოწმებს განაცხადს და დადასტურების შემდეგ ის თქვენს შედეგებში ჩაითვლება.",
          "Brought in a client? Register them here. An administrator verifies each submission, and once approved it counts toward your results."
        )}
      />

      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-start">
        <SubmitClientForm className="lg:sticky lg:top-20" />

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{t("ჩემი განაცხადები", "My submissions")}</h2>
            <div role="radiogroup" aria-label={t("სტატუსის ფილტრი", "Status filter")} className="flex flex-wrap gap-1">
              {filters.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  role="radio"
                  aria-checked={filter === f.value}
                  onClick={() => setFilter(f.value)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    filter === f.value && "border-foreground/20 bg-card text-foreground shadow-sm"
                  )}
                >
                  {f.label} <span className="tabular-nums">{f.count}</span>
                </button>
              ))}
            </div>
          </div>

          {submissions.isPending ? (
            <Skeleton className="h-48 rounded-2xl" />
          ) : submissions.error ? (
            <ErrorState error={submissions.error} onRetry={() => void submissions.refetch()} />
          ) : !shown.length ? (
            <EmptyState
              icon={Inbox}
              title={filter === "all" ? t("განაცხადები ჯერ არ გაქვთ", "No submissions yet") : t("ამ სტატუსით განაცხადი არ არის", "No submissions with this status")}
              description={
                filter === "all"
                  ? t("გამოიყენეთ ფორმა, რომ დაარეგისტრიროთ თქვენი პირველი კლიენტი.", "Use the form to register your first client.")
                  : undefined
              }
            />
          ) : (
            <SubmissionList submissions={shown} allowWithdraw />
          )}
        </section>
      </div>
    </div>
  )
}
