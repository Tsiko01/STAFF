import { useState } from "react"
import { AlertTriangle, CheckCircle2, ChevronDown, Clock, Loader2, Mail, MinusCircle, RotateCw } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useRetryEmails } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { EMAIL_STATUS_LABEL, EMAIL_TYPE_LABEL } from "@/lib/automation"
import { useT } from "@/lib/i18n"
import { useNow } from "@/lib/internship"
import { cn } from "@/lib/utils"
import type { EmailNotification, EmailStatus } from "@/types/database"

const STATUS_STYLE: Record<EmailStatus, { className: string; icon: typeof Mail }> = {
  sent: { className: "border-emerald-600/30 bg-emerald-50 text-emerald-800", icon: CheckCircle2 },
  pending: { className: "border-amber-600/30 bg-amber-50 text-amber-800", icon: Clock },
  processing: { className: "border-amber-600/30 bg-amber-50 text-amber-800", icon: Loader2 },
  failed: { className: "border-destructive/30 bg-destructive/5 text-destructive", icon: AlertTriangle },
  skipped: { className: "border-dashed text-muted-foreground", icon: MinusCircle },
}

export function EmailStatusBadge({ status }: { status: EmailStatus }) {
  const t = useT()
  const meta = STATUS_STYLE[status]
  return (
    <Badge variant="outline" className={cn("gap-1", meta.className)}>
      <meta.icon />
      {t(...EMAIL_STATUS_LABEL[status])}
    </Badge>
  )
}

/** Retry button for one failed email (admins). */
export function RetryEmailButton({ email, size = "xs" }: { email: EmailNotification; size?: "xs" | "sm" }) {
  const t = useT()
  const retry = useRetryEmails()
  const now = useNow(60_000)
  if (email.status !== "failed") return null
  const expired = new Date(email.expires_at).getTime() <= now
  return (
    <Button
      variant="outline"
      size={size}
      disabled={retry.isPending || expired}
      title={expired ? t("შინაარსი მოძველებულია — ხელახლა აღარ გაიგზავნება", "Out of date — won't be sent again") : undefined}
      onClick={async () => {
        try {
          await retry.mutateAsync(email.id)
          toast.success(t("ელფოსტა ხელახლა ჩადგა რიგში", "Email queued again"), {
            description: t("სტატუსი „გაიგზავნა“ გამოჩნდება მხოლოდ მიწოდების შემდეგ.", "It shows as sent only once delivered."),
          })
        } catch (err) {
          toast.error(t("ხელახლა გაგზავნა ვერ მოხერხდა", "Couldn't resend"), { description: errorMessage(err) })
        }
      }}
    >
      <RotateCw data-icon="inline-start" />
      {t("ხელახლა", "Retry")}
    </Button>
  )
}

/** Subject, recipient, attempts and the exact error (if any) of one email. */
export function EmailDetails({ email }: { email: EmailNotification }) {
  const t = useT()
  return (
    <div className="mt-2 space-y-2 rounded-lg bg-secondary/60 p-3 text-xs">
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
        <dt className="text-muted-foreground">{t("მიმღები", "To")}</dt>
        <dd className="break-all">{email.recipient_email}</dd>
        <dt className="text-muted-foreground">{t("ტიპი", "Type")}</dt>
        <dd>{t(...EMAIL_TYPE_LABEL[email.email_type])}</dd>
        <dt className="text-muted-foreground">{t("დაგეგმილი", "Scheduled")}</dt>
        <dd className="tabular-nums">{formatDate(email.scheduled_at, { withTime: true })}</dd>
        {email.sent_at ? (
          <>
            <dt className="text-muted-foreground">{t("გაიგზავნა", "Sent")}</dt>
            <dd className="tabular-nums">{formatDate(email.sent_at, { withTime: true })}</dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">{t("მცდელობები", "Attempts")}</dt>
        <dd className="tabular-nums">
          {email.retry_count}/{email.max_attempts}
          {email.status === "failed" && email.next_attempt_at
            ? ` · ${t("შემდეგი", "next")} ${formatDate(email.next_attempt_at, { withTime: true })}`
            : email.status === "failed"
              ? ` · ${t("ავტომატური ცდა აღარ იქნება", "no more automatic attempts")}`
              : ""}
        </dd>
        {email.error_message ? (
          <>
            <dt className="text-destructive">{t("შეცდომა", "Error")}</dt>
            <dd className="break-words text-destructive">{email.error_message}</dd>
          </>
        ) : null}
      </dl>
      <pre className="border-t pt-2 font-sans whitespace-pre-wrap text-muted-foreground">{email.body}</pre>
    </div>
  )
}

/** Collapsible log of one person's automated emails (newest first). */
export function EmailHistory({ emails, className }: { emails: EmailNotification[]; className?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const sent = emails.filter((e) => e.status === "sent").length
  const waiting = emails.filter((e) => e.status === "pending" || e.status === "processing").length
  const failed = emails.filter((e) => e.status === "failed").length

  if (!emails.length) {
    return (
      <p className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
        <Mail className="size-3.5" />
        {t("ავტომატური ელფოსტა ჯერ არ შექმნილა", "No automated emails yet")}
      </p>
    )
  }

  return (
    <div className={cn("rounded-xl border bg-card text-sm", className)}>
      <Button
        variant="ghost"
        className="h-auto w-full justify-between rounded-xl px-3 py-2 font-normal"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-left">
          <Mail className="size-3.5 text-muted-foreground" />
          <span className="font-medium">
            {t("ელფოსტის ისტორია", "Email history")} · {sent} {t("გაგზავნილი", "sent")}
          </span>
          {waiting ? <span className="text-xs text-amber-700">{waiting} {t("რიგში", "pending")}</span> : null}
          {failed ? <span className="text-xs text-destructive">{failed} {t("ვერ გაიგზავნა", "failed")}</span> : null}
        </span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </Button>
      {open ? (
        <ul className="divide-y border-t" data-no-reveal>
          {emails.map((e) => (
            <li key={e.id} className="px-3 py-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <button
                  type="button"
                  className="min-w-0 flex-1 truncate text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => setExpanded((id) => (id === e.id ? null : e.id))}
                  aria-expanded={expanded === e.id}
                >
                  {e.subject}
                </button>
                <EmailStatusBadge status={e.status} />
                <RetryEmailButton email={e} />
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {formatDate(e.sent_at ?? e.created_at, { withTime: true })}
                </span>
              </div>
              {expanded === e.id ? <EmailDetails email={e} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
