import { useMemo } from "react"
import { FlaskConical, Inbox, MessagesSquare, Send, Sparkles, UserPlus, Wallet } from "lucide-react"
import { Link } from "react-router"

import { AdminCard } from "@/components/admin/admin-ui"
import { PerformanceOverview } from "@/components/analytics/performance-overview"
import { SubmissionColumns } from "@/components/analytics/submission-chart"
import { SubmissionList } from "@/components/clients/submission-list"
import { FormField } from "@/components/common/form-field"
import { PageHeader, SectionHeading } from "@/components/common/page-header"
import { EmptyState } from "@/components/common/states"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { shiftDay, tbilisiToday } from "@/lib/format"
import { useT, type Text } from "@/lib/i18n"
import type { ClientSubmission, EmployeePerformance, SeriesPoint } from "@/types/database"

// =============================================================================
// DEV-ONLY design preview (route /preview, only registered in `npm run dev`).
// Real layout and components with SAMPLE numbers, so the motion redesign can be
// reviewed on localhost without signing in. Nothing here reaches production.
// =============================================================================

const SAMPLE_PERF: EmployeePerformance = {
  employee_id: "preview",
  full_name: "Preview",
  email: "preview@localhost",
  avatar_url: null,
  role: "staff",
  total_submissions: 31,
  approved: 24,
  pending: 3,
  rejected: 4,
  approved_today: 1,
  approved_this_week: 5,
  approved_this_month: 11,
  submitted_this_month: 14,
  approval_rate: 85.7,
  rejection_rate: 14.3,
  last_submitted_at: null,
  last_approved_at: null,
}

const FEATURES: { icon: typeof Sparkles; title: Text; text: Text }[] = [
  {
    icon: Sparkles,
    title: ["სინათლე მაუსს მიჰყვება", "Light follows the cursor"],
    text: ["რგოლი, სინათლის ლაქა და ნაპერწკლების კვალი.", "A ring, a pool of light and a sparkle trail."],
  },
  {
    icon: MessagesSquare,
    title: ["ბარათების პროჟექტორი", "Card spotlights"],
    text: ["გადაატარეთ მაუსი ბარათს — სინათლე მიყვება.", "Move over a card — the light tracks you."],
  },
  {
    icon: Wallet,
    title: ["მაგნიტური ღილაკები", "Magnetic buttons"],
    text: ["ღილაკები ოდნავ იხრებიან მაუსისკენ.", "Buttons lean gently toward the pointer."],
  },
]

function sampleSeries(): SeriesPoint[] {
  const today = tbilisiToday()
  const approved = [1, 0, 2, 1, 3, 2, 0, 1, 4, 2, 3, 1, 2, 1]
  const pending = [0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 2]
  const rejected = [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]
  return approved.map((a, i) => ({
    bucket_start: shiftDay(today, i - 13),
    approved: a,
    pending: pending[i],
    rejected: rejected[i],
  }))
}

function sampleSubmissions(): ClientSubmission[] {
  const today = tbilisiToday()
  const base = { employee_id: "preview", service: "", notes: "", reviewed_by: null, updated_at: new Date().toISOString() }
  const rows: [string, string, ClientSubmission["status"], number, string, string | null][] = [
    ["Café Lazuri", "+995 555 12 34 56", "pending", 0, "QR menu", null],
    ["Nino Beridze", "+995 599 11 22 33", "approved", 1, "Website", null],
    ["Gym Fit", "+995 577 00 00 01", "approved", 3, "Landing page", null],
    ["Bakery Puri", "+995 511 22 33 44", "rejected", 5, "", "Already a client through Instagram"],
  ]
  return rows.map(([name, phone, status, daysAgo, service, reason], i) => ({
    ...base,
    id: `preview-${i}`,
    client_name: name,
    client_phone: phone,
    phone_normalized: phone.replace(/\D/g, ""),
    service,
    referral_date: shiftDay(today, -daysAgo),
    status,
    rejection_reason: reason,
    reviewed_at: status === "pending" ? null : new Date(Date.now() - daysAgo * 36e5 * 20).toISOString(),
    created_at: new Date(Date.now() - daysAgo * 36e5 * 24 - 36e5).toISOString(),
  }))
}

export function DesignPreviewPage() {
  const t = useT()
  const series = useMemo(() => sampleSeries(), [])
  const submissions = useMemo(() => sampleSubmissions(), [])

  return (
    <div className="space-y-10">
      <div className="flex items-center gap-2 rounded-full border border-dashed border-sky-500/50 bg-sky-50/80 px-4 py-2 text-xs font-medium text-sky-900">
        <FlaskConical className="size-3.5 shrink-0" />
        {t(
          "დიზაინის გადახედვა — მხოლოდ localhost-ზე. ციფრები სანიმუშოა, არა რეალური მონაცემები.",
          "Design preview — localhost only. Numbers are sample data, not real records."
        )}
      </div>

      <PageHeader
        eyebrow={t("ანიმაციების გადახედვა", "Motion preview")}
        title={t("სინათლე, რომელიც მოძრაობს", "Light that moves with you")}
        description={t(
          "გადაატარეთ მაუსი, დაასქროლეთ და დააჭირეთ — ყველაფერი რეაგირებს. ქვემოთ რეალური კომპონენტებია სანიმუშო მონაცემებით.",
          "Move the mouse, scroll and click — everything responds. Below are the real components with sample data."
        )}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/login">{t("შესვლის გვერდი", "Sign-in page")}</Link>
            </Button>
            <Button>
              <UserPlus data-icon="inline-start" />
              {t("კლიენტის რეგისტრაცია", "Register a client")}
            </Button>
          </>
        }
      />

      <PerformanceOverview perf={SAMPLE_PERF} />

      <AdminCard
        title={t("კლიენტების მოზიდვის დინამიკა", "Client acquisition performance")}
        description={t("ბოლო 14 დღე · სანიმუშო", "Last 14 days · sample")}
      >
        <SubmissionColumns data={series} granularity="day" />
      </AdminCard>

      <section className="space-y-4">
        <SectionHeading
          title={t("რა შეიცვალა", "What's new")}
          description={t("სცადეთ თითოეული ბარათზე", "Try it on each card")}
        />
        <div className="grid gap-4 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title[1]} className="rounded-2xl border bg-card p-6">
              <span className="flex size-11 items-center justify-center rounded-xl bg-lumen-soft text-lumen-strong ring-1 ring-lumen/30">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-4 font-semibold">{t(...title)}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{t(...text)}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-start">
        <form className="grid gap-4 rounded-2xl border bg-card p-6" onSubmit={(e) => e.preventDefault()}>
          <h2 className="font-semibold">{t("ფორმის ველები", "Form fields")}</h2>
          <FormField label={t("კლიენტის სრული სახელი", "Client full name")} htmlFor="pv-name">
            <Input id="pv-name" placeholder={t("მაგ. ნინო ბერიძე", "e.g. Nino Beridze")} />
          </FormField>
          <FormField label={t("დამატებითი შენიშვნა", "Additional notes")} htmlFor="pv-notes" optional>
            <Textarea id="pv-notes" className="min-h-20" />
          </FormField>
          <div className="flex flex-wrap gap-2">
            <Button type="submit">
              <Send data-icon="inline-start" />
              {t("გაგზავნა", "Send")}
            </Button>
            <Button type="button" variant="outline">
              {t("გაუქმება", "Cancel")}
            </Button>
          </div>
        </form>
        <section className="space-y-3">
          <h2 className="font-semibold">{t("ბოლო განაცხადები (სანიმუშო)", "Recent submissions (sample)")}</h2>
          <SubmissionList submissions={submissions} />
        </section>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border bg-card p-6">
          <h2 className="font-semibold">{t("ჩატვირთვა", "Loading state")}</h2>
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-24 rounded-xl" />
        </div>
        <EmptyState
          icon={Inbox}
          title={t("ცარიელი მდგომარეობა", "Empty state")}
          description={t("დაასქროლეთ ქვემოთ — ბლოკები ადგილზე ამოდიან.", "Scroll down — blocks rise into place.")}
        />
      </div>

      <div className="h-24" />
    </div>
  )
}
