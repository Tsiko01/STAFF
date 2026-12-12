import { useMemo, useState } from "react"
import { AlertTriangle, CheckCircle2, Hourglass, Info, Mail, MinusCircle, RotateCw, Search } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { EmailDetails, EmailStatusBadge, RetryEmailButton } from "@/components/admin/email-history"
import { StatTile } from "@/components/analytics/stat-tile"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { EMAIL_TYPE_LABEL } from "@/lib/automation"
import { useEmailNotifications, useProfiles, useRetryEmails } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { useT, type Text } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import type { EmailStatus, EmailType } from "@/types/database"

type StatusFilter = "all" | "failed" | "waiting" | "sent" | "skipped"

const STATUS_FILTERS: { value: StatusFilter; label: Text; match: (s: EmailStatus) => boolean }[] = [
  { value: "all", label: ["ყველა", "All"], match: () => true },
  { value: "failed", label: ["ვერ გაიგზავნა", "Failed"], match: (s) => s === "failed" },
  { value: "waiting", label: ["რიგში", "Pending"], match: (s) => s === "pending" || s === "processing" },
  { value: "sent", label: ["გაიგზავნა", "Sent"], match: (s) => s === "sent" },
  { value: "skipped", label: ["გამოტოვებული", "Skipped"], match: (s) => s === "skipped" },
]

/** Delivery log of every automated email, with retry for failures (admins only — route + RLS). */
export function AdminEmailsPage() {
  const t = useT()
  const emails = useEmailNotifications(null)
  const profiles = useProfiles()
  const retry = useRetryEmails()
  const [status, setStatus] = useState<StatusFilter>("all")
  const [type, setType] = useState<EmailType | "all">("all")
  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState<string | null>(null)

  const all = useMemo(() => emails.data ?? [], [emails.data])
  const names = useMemo(
    () =>
      new Map(
        (profiles.data ?? []).map((p) => [p.id, `${p.full_name || p.email}${p.deleted_at ? ` (${t("წაშლილი", "deleted")})` : ""}`])
      ),
    [profiles.data, t]
  )
  const count = (f: StatusFilter) => all.filter((e) => STATUS_FILTERS.find((x) => x.value === f)!.match(e.status)).length
  const failed = count("failed")

  const rows = useMemo(() => {
    const match = STATUS_FILTERS.find((f) => f.value === status)!.match
    const q = query.trim().toLowerCase()
    return all.filter(
      (e) =>
        match(e.status) &&
        (type === "all" || e.email_type === type) &&
        (!q ||
          e.recipient_email.toLowerCase().includes(q) ||
          e.subject.toLowerCase().includes(q) ||
          (names.get(e.user_id) ?? "").toLowerCase().includes(q))
    )
  }, [all, status, type, query, names])

  const retryAll = async () => {
    try {
      const n = await retry.mutateAsync(null)
      toast.success(t(`${n} ელფოსტა ხელახლა ჩადგა რიგში`, `${n} ${n === 1 ? "email" : "emails"} queued again`), {
        description: t("„გაიგზავნა“ გამოჩნდება მხოლოდ მიწოდების შემდეგ.", "They show as sent only once delivered."),
      })
    } catch (err) {
      toast.error(t("ხელახლა გაგზავნა ვერ მოხერხდა", "Couldn't resend"), { description: errorMessage(err) })
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label={t("გაიგზავნა", "Sent")} value={emails.isPending ? "–" : count("sent")} icon={CheckCircle2} tone="text-emerald-600" />
        <StatTile
          label={t("რიგში", "Pending")}
          value={emails.isPending ? "–" : count("waiting")}
          icon={Hourglass}
          tone="text-amber-600"
          note={t("ჯერ არ არის მიწოდებული", "Not delivered yet")}
        />
        <StatTile
          label={t("ვერ გაიგზავნა", "Failed")}
          value={emails.isPending ? "–" : failed}
          icon={AlertTriangle}
          tone="text-destructive"
          highlight={failed > 0}
        />
        <StatTile
          label={t("გამოტოვებული", "Skipped")}
          value={emails.isPending ? "–" : count("skipped")}
          icon={MinusCircle}
          note={t("მოძველდა ან აღარ არის საჭირო", "Out of date or no longer needed")}
        />
      </div>

      <div role="note" className="flex gap-3 rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-lumen-strong" />
        <p>
          {t(
            "„გაიგზავნა“ ნიშნავს, რომ ელფოსტის სერვისმა (Resend) წერილი მიიღო. „რიგში“ — ჯერ არ გაგზავნილა. ვერ გაგზავნილი წერილი ავტომატურად რამდენჯერმე მეორდება; მუდმივი შეცდომის (მაგ. არასწორი მისამართი) შემდეგ შეგიძლიათ ხელით გაიმეოროთ. მოძველებული წერილი (მაგ. გუშინდელი შეხსენება) აღარ იგზავნება.",
            '"Sent" means the email service (Resend) accepted the message. "Pending" means not sent yet. Failed emails are retried automatically a few times; after a permanent error (e.g. a bad address) you can retry by hand. Out-of-date emails (e.g. yesterday\'s reminder) are never sent late.'
          )}
        </p>
      </div>

      <AdminCard
        title={t("ელფოსტის ისტორია", "Email history")}
        description={t("ბოლო 500 ავტომატური წერილი, უახლესი პირველი.", "The latest 500 automated emails, newest first.")}
        actions={
          failed > 0 ? (
            <Button variant="outline" size="sm" onClick={retryAll} disabled={retry.isPending}>
              <RotateCw data-icon="inline-start" />
              {t(`ყველა წარუმატებლის გამეორება (${failed})`, `Retry all failed (${failed})`)}
            </Button>
          ) : null
        }
      >
        <div className="space-y-3 border-b px-5 py-4 sm:px-6">
          <div role="tablist" aria-label={t("სტატუსი", "Status")} className="inline-flex w-max max-w-full gap-1 overflow-x-auto rounded-lg bg-secondary p-1">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.value}
                type="button"
                role="tab"
                aria-selected={status === f.value}
                onClick={() => setStatus(f.value)}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                  status === f.value && "bg-card text-foreground shadow-sm ring-1 ring-border"
                )}
              >
                {t(...f.label)} <span className="tabular-nums">{emails.isPending ? "" : count(f.value)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <select
            value={type}
            onChange={(e) => setType(e.target.value as EmailType | "all")}
            aria-label={t("ტიპი", "Type")}
            className="h-8 rounded-lg border bg-card px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="all">{t("ყველა ტიპი", "All types")}</option>
            {(Object.keys(EMAIL_TYPE_LABEL) as EmailType[]).map((k) => (
              <option key={k} value={k}>
                {t(...EMAIL_TYPE_LABEL[k])}
              </option>
            ))}
          </select>
          <div className="relative sm:ml-auto sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("ძებნა: სახელი, ელფოსტა, თემა", "Search: name, email, subject")}
              aria-label={t("ძებნა", "Search")}
              className="pl-8"
            />
          </div>
          </div>
        </div>

        {emails.isPending ? (
          <ListSkeletonRows rows={4} />
        ) : emails.error ? (
          <ErrorState className="m-5 border-0" error={emails.error} onRetry={() => void emails.refetch()} />
        ) : !rows.length ? (
          <EmptyState
            className="m-5"
            icon={Mail}
            title={all.length ? t("ამ ფილტრით ელფოსტა ვერ მოიძებნა", "No emails match this filter") : t("ავტომატური ელფოსტა ჯერ არ შექმნილა", "No automated emails yet")}
          />
        ) : (
          <ul className="divide-y" data-no-reveal>
            {rows.map((e) => (
              <li key={e.id} className="px-5 py-3 sm:px-6">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <button
                    type="button"
                    onClick={() => setExpanded((id) => (id === e.id ? null : e.id))}
                    aria-expanded={expanded === e.id}
                    className="min-w-0 flex-1 basis-64 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="block truncate text-sm font-medium hover:underline">{e.subject}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {names.get(e.user_id) ?? "—"} · {e.recipient_email} · {t(...EMAIL_TYPE_LABEL[e.email_type])}
                    </span>
                  </button>
                  <EmailStatusBadge status={e.status} />
                  <RetryEmailButton email={e} />
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatDate(e.sent_at ?? e.created_at, { withTime: true })}
                  </span>
                </div>
                {e.status === "failed" && e.error_message && expanded !== e.id ? (
                  <p className="mt-1 truncate text-xs text-destructive">{e.error_message}</p>
                ) : null}
                {expanded === e.id ? <EmailDetails email={e} /> : null}
              </li>
            ))}
          </ul>
        )}
      </AdminCard>
    </div>
  )
}
