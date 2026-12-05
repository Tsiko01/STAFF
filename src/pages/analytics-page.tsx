import { ArrowRight, Inbox, UserPlus } from "lucide-react"
import { Link, Navigate } from "react-router"

import { PerformanceOverview } from "@/components/analytics/performance-overview"
import { SubmissionChartCard } from "@/components/analytics/submission-chart"
import { SubmissionList } from "@/components/clients/submission-list"
import { PageHeader, SectionHeading } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useClientSubmissions, useEmployeePerformance } from "@/lib/data"
import { useT } from "@/lib/i18n"
import { useAuth } from "@/providers/auth-provider"

const RECENT = 6

/**
 * Personal analytics for staff and interns. RLS guarantees the queries here
 * only ever return the signed-in person's own rows. Admins use the
 * company-wide dashboard in the admin panel instead.
 */
export function AnalyticsPage() {
  const { profile, isAdmin } = useAuth()
  const t = useT()
  const performance = useEmployeePerformance(!isAdmin)
  const submissions = useClientSubmissions({ enabled: !isAdmin })

  if (isAdmin) return <Navigate to="/admin/analytics" replace />
  if (!profile) return null

  const mine = performance.data?.find((p) => p.employee_id === profile.id)
  const recent = (submissions.data ?? []).filter((s) => s.employee_id === profile.id).slice(0, RECENT)
  const error = performance.error ?? submissions.error

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("ანალიტიკა", "Analytics")}
        title={t("ჩემი შედეგები", "My performance")}
        description={t(
          "თქვენი მოყვანილი კლიენტები და მათი სტატუსი. შედეგებში ითვლება მხოლოდ ადმინისტრატორის მიერ დადასტურებული კლიენტები.",
          "The clients you've brought in and their status. Only clients approved by an administrator count toward your results."
        )}
        actions={
          <Button asChild>
            <Link to="/clients">
              <UserPlus data-icon="inline-start" />
              {t("ახალი კლიენტის რეგისტრაცია", "Register a new client")}
            </Link>
          </Button>
        }
      />

      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void performance.refetch()
            void submissions.refetch()
          }}
        />
      ) : performance.isPending ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <PerformanceOverview perf={mine} />
      )}

      <SubmissionChartCard employeeId={profile.id} />

      <section className="space-y-3">
        <SectionHeading
          title={t("ბოლო განაცხადები", "Recent client submissions")}
          description={t("სტატუსი და გაგზავნის თარიღი", "Status and submission date")}
          actions={
            recent.length ? (
              <Button asChild variant="ghost" size="sm">
                <Link to="/clients">
                  {t("ყველას ნახვა", "View all")}
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            ) : null
          }
        />
        {submissions.isPending ? (
          <Skeleton className="h-40 rounded-2xl" />
        ) : !recent.length ? (
          <EmptyState
            icon={Inbox}
            title={t("განაცხადები ჯერ არ გაქვთ", "No submissions yet")}
            description={t(
              "როცა კლიენტს მოიყვანთ, დაარეგისტრირეთ ის — ადმინისტრატორის დადასტურების შემდეგ აქ გამოჩნდება თქვენს შედეგებში.",
              "When you bring in a client, register them — once an administrator approves it, it shows up in your results here."
            )}
            action={
              <Button asChild size="sm">
                <Link to="/clients">
                  <UserPlus data-icon="inline-start" />
                  {t("კლიენტის რეგისტრაცია", "Register a client")}
                </Link>
              </Button>
            }
          />
        ) : (
          <SubmissionList submissions={recent} />
        )}
      </section>
    </div>
  )
}
