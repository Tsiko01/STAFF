import { useMemo, useState } from "react"
import { AlertTriangle, Check, Inbox, Loader2, Search, X } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { SubmissionStatusBadge } from "@/components/clients/submission-status"
import { STATUS_META, STATUS_ORDER } from "@/lib/submission-status"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { FormField } from "@/components/common/form-field"
import { EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useClientSubmissions, useProfiles, useReviewSubmission } from "@/lib/data"
import { errorMessage, formatDate, formatDay, tbilisiDay } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import type { ClientSubmission, Profile, SubmissionStatus } from "@/types/database"

type StatusFilter = SubmissionStatus | "all"
const PAGE = 50

function personName(p: Profile | undefined, fallback: string) {
  return p?.full_name || p?.email || fallback
}

/** Rejection reason dialog. Stays open on error so the admin can retry. */
function RejectDialog({
  submission,
  onClose,
  onReject,
}: {
  submission: ClientSubmission | null
  onClose: () => void
  onReject: (reason: string) => Promise<void>
}) {
  const t = useT()
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      await onReject(reason)
      setReason("")
      onClose()
    } catch {
      // reported by the caller
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={Boolean(submission)} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{t(`უარვყოთ „${submission?.client_name ?? ""}“?`, `Reject "${submission?.client_name ?? ""}"?`)}</DialogTitle>
            <DialogDescription>
              {t(
                "კლიენტი არ ჩაითვლება თანამშრომლის შედეგებში. მიზეზს თანამშრომელი დაინახავს.",
                "The client won't count toward the employee's results. The employee will see the reason."
              )}
            </DialogDescription>
          </DialogHeader>
          <FormField label={t("უარის მიზეზი", "Rejection reason")} htmlFor="reject-reason" optional>
            <Textarea
              id="reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("მაგ. კლიენტი უკვე გვყავდა სხვა წყაროდან", "e.g. This client already came to us through another channel")}
              maxLength={1000}
              className="min-h-24"
              autoFocus
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
              {t("გაუქმება", "Cancel")}
            </Button>
            <Button type="submit" variant="destructive" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <X data-icon="inline-start" />}
              {t("უარყოფა", "Reject")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function AdminVerificationPage() {
  const t = useT()
  const submissions = useClientSubmissions()
  const profiles = useProfiles()
  const review = useReviewSubmission()

  const [status, setStatus] = useState<StatusFilter>("pending")
  const [employee, setEmployee] = useState("all")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [query, setQuery] = useState("")
  const [limit, setLimit] = useState(PAGE)
  const [toApprove, setToApprove] = useState<ClientSubmission | null>(null)
  const [toReject, setToReject] = useState<ClientSubmission | null>(null)

  const all = useMemo(() => submissions.data ?? [], [submissions.data])
  const people = useMemo(() => new Map((profiles.data ?? []).map((p) => [p.id, p])), [profiles.data])

  // Everyone who has ever submitted, for the employee filter.
  const submitters = useMemo(() => {
    const ids = [...new Set(all.map((s) => s.employee_id))]
    return ids
      .map((id) => ({ id, name: personName(people.get(id), t("წაშლილი წევრი", "Deleted member")) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [all, people, t])

  // Same phone number submitted by someone else (open or approved) — worth a look before approving.
  const duplicates = useMemo(() => {
    const byPhone = new Map<string, ClientSubmission[]>()
    for (const s of all) {
      if (s.status === "rejected") continue
      byPhone.set(s.phone_normalized, [...(byPhone.get(s.phone_normalized) ?? []), s])
    }
    return byPhone
  }, [all])

  const scoped = useMemo(() => {
    const q = query.trim().toLowerCase()
    const qDigits = q.replace(/\D/g, "")
    return all.filter((s) => {
      if (employee !== "all" && s.employee_id !== employee) return false
      const day = tbilisiDay(s.created_at)
      if (from && day < from) return false
      if (to && day > to) return false
      if (q && !s.client_name.toLowerCase().includes(q) && !(qDigits && s.phone_normalized.includes(qDigits))) return false
      return true
    })
  }, [all, employee, from, to, query])

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: scoped.length, pending: 0, approved: 0, rejected: 0 }
    for (const s of scoped) c[s.status] += 1
    return c
  }, [scoped])

  const rows = status === "all" ? scoped : scoped.filter((s) => s.status === status)
  // Oldest pending first (first in, first reviewed); otherwise newest first.
  const ordered = status === "pending" ? [...rows].reverse() : rows
  const visible = ordered.slice(0, limit)
  const filtersActive = employee !== "all" || from || to || query

  const approve = async () => {
    if (!toApprove) return
    try {
      await review.mutateAsync({ id: toApprove.id, approve: true })
      toast.success(t(`„${toApprove.client_name}“ დადასტურდა`, `"${toApprove.client_name}" approved`), {
        description: t("თანამშრომელს შეტყობინება გაეგზავნა.", "The employee has been notified."),
      })
    } catch (err) {
      toast.error(t("დადასტურება ვერ მოხერხდა", "Couldn't approve"), { description: errorMessage(err) })
      throw err
    }
  }

  const reject = async (reason: string) => {
    if (!toReject) return
    try {
      await review.mutateAsync({ id: toReject.id, approve: false, reason })
      toast.success(t(`„${toReject.client_name}“ უარყოფილია`, `"${toReject.client_name}" rejected`), {
        description: t("თანამშრომელს შეტყობინება გაეგზავნა.", "The employee has been notified."),
      })
    } catch (err) {
      toast.error(t("უარყოფა ვერ მოხერხდა", "Couldn't reject"), { description: errorMessage(err) })
      throw err
    }
  }

  const duplicateNote = (s: ClientSubmission) => {
    const others = (duplicates.get(s.phone_normalized) ?? []).filter((o) => o.id !== s.id && o.employee_id !== s.employee_id)
    if (!others.length || s.status !== "pending") return null
    const approvedOther = others.find((o) => o.status === "approved")
    const who = personName(people.get((approvedOther ?? others[0]).employee_id), "—")
    return (
      <p className="mt-1 flex items-start gap-1 text-xs whitespace-normal text-amber-800">
        <AlertTriangle className="mt-0.5 size-3 shrink-0" />
        {approvedOther
          ? t(`ეს ნომერი უკვე დადასტურებულია: ${who}`, `This number is already approved for ${who}`)
          : t(`იგივე ნომერი გაგზავნა: ${who}`, `Same number also submitted by ${who}`)}
      </p>
    )
  }

  const actions = (s: ClientSubmission, full = false) =>
    s.status === "pending" ? (
      <div className={cn("flex gap-1.5", full ? "w-full" : "justify-end")}>
        <Button size="sm" onClick={() => setToApprove(s)} className={cn("bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500", full && "flex-1")}>
          <Check data-icon="inline-start" />
          {t("დადასტურება", "Approve")}
        </Button>
        <Button size="sm" variant="destructive" onClick={() => setToReject(s)} className={cn(full && "flex-1")}>
          <X data-icon="inline-start" />
          {t("უარყოფა", "Reject")}
        </Button>
      </div>
    ) : (
      <p className={cn("text-xs text-muted-foreground", !full && "text-right")}>
        {s.reviewed_by
          ? personName(people.get(s.reviewed_by), "—")
          : t("ადმინისტრატორი", "Administrator")}
        <br />
        {s.reviewed_at ? formatDate(s.reviewed_at, { withTime: true }) : null}
      </p>
    )

  const error = submissions.error ?? profiles.error
  const deletedMember = t("წაშლილი წევრი", "Deleted member")

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        {STATUS_ORDER.map((s) => {
          const meta = STATUS_META[s]
          const Icon = meta.icon
          const n = all.filter((x) => x.status === s).length
          return (
            <div key={s} className={cn("rounded-2xl border bg-card p-4", s === "pending" && n > 0 && "border-amber-500/50 bg-amber-50/60")}>
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Icon className={cn("size-3.5", meta.text)} />
                {t(...meta.label)}
              </p>
              <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{submissions.isPending ? "–" : n}</p>
            </div>
          )
        })}
      </div>

      <AdminCard
        title={t("კლიენტების დადასტურება", "Client verification")}
        description={t(
          "თანამშრომლებისა და სტაჟიორების მიერ დარეგისტრირებული კლიენტები. დადასტურებული კლიენტი ერთხელ და მხოლოდ ერთხელ ემატება თანამშრომლის შედეგებს.",
          "Clients registered by staff and interns. An approved client is added to the employee's results exactly once."
        )}
      >
        {/* Filters */}
        <div className="grid gap-3 border-b px-5 py-4 sm:px-6">
          <div role="radiogroup" aria-label={t("სტატუსი", "Status")} className="flex flex-wrap gap-1">
            {(["pending", "approved", "rejected", "all"] as StatusFilter[]).map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={status === value}
                onClick={() => {
                  setStatus(value)
                  setLimit(PAGE)
                }}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  status === value && "border-foreground/20 bg-card text-foreground shadow-sm"
                )}
              >
                {value !== "all" ? <span className={cn("size-2 rounded-full", STATUS_META[value].swatch)} aria-hidden="true" /> : null}
                {value === "all" ? t("ყველა", "All") : t(...STATUS_META[value].label)}
                <span className="tabular-nums">{counts[value]}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("ძებნა: სახელი ან ტელეფონი", "Search name or phone")}
                aria-label={t("ძებნა", "Search")}
                className="pl-8"
              />
            </div>
            <Select value={employee} onValueChange={setEmployee}>
              <SelectTrigger className="w-full" aria-label={t("თანამშრომელი", "Employee")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("ყველა თანამშრომელი", "All employees")}</SelectItem>
                {submitters.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Label htmlFor="ver-from" className="shrink-0 text-xs text-muted-foreground">
                {t("დან", "From")}
              </Label>
              <Input id="ver-from" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="ver-to" className="shrink-0 text-xs text-muted-foreground">
                {t("მდე", "To")}
              </Label>
              <Input id="ver-to" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{t("თარიღის ფილტრი ეხება გაგზავნის თარიღს.", "The date filter uses the submission date.")}</span>
            {filtersActive ? (
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  setEmployee("all")
                  setFrom("")
                  setTo("")
                  setQuery("")
                }}
              >
                {t("ფილტრების გასუფთავება", "Clear filters")}
              </Button>
            ) : null}
          </div>
        </div>

        {submissions.isPending || profiles.isPending ? (
          <ListSkeletonRows rows={4} />
        ) : error ? (
          <ErrorState
            className="m-5 border-0"
            error={error}
            onRetry={() => {
              void submissions.refetch()
              void profiles.refetch()
            }}
          />
        ) : !visible.length ? (
          <EmptyState
            className="m-5"
            icon={Inbox}
            title={
              status === "pending" && !filtersActive
                ? t("დასადასტურებელი არაფერია", "Nothing to verify")
                : t("განაცხადები ვერ მოიძებნა", "No submissions found")
            }
            description={
              status === "pending" && !filtersActive
                ? t("ახალი განაცხადები აქ გამოჩნდება და შეტყობინებას მიიღებთ.", "New submissions appear here, and you'll get a notification.")
                : t("სცადეთ სხვა ფილტრები.", "Try different filters.")
            }
          />
        ) : (
          <>
            {/* Desktop / tablet: table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-6">{t("თანამშრომელი", "Employee / intern")}</TableHead>
                    <TableHead>{t("კლიენტი", "Client")}</TableHead>
                    <TableHead>{t("ტელეფონი", "Phone")}</TableHead>
                    <TableHead>{t("გაგზავნილია", "Submitted")}</TableHead>
                    <TableHead>{t("მოყვანის თარიღი", "Referral date")}</TableHead>
                    <TableHead>{t("შენიშვნა", "Notes")}</TableHead>
                    <TableHead>{t("სტატუსი", "Status")}</TableHead>
                    <TableHead className="pr-6 text-right">{t("მოქმედება", "Action")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((s) => {
                    const who = people.get(s.employee_id)
                    return (
                      <TableRow key={s.id} className="align-top">
                        <TableCell className="py-3 pl-6">
                          <div className="flex items-center gap-2">
                            <UserAvatar profile={who ?? null} className="size-7" />
                            <div className="min-w-0">
                              <p className="max-w-36 truncate font-medium">{personName(who, deletedMember)}</p>
                              {who?.role === "intern" ? (
                                <p className="text-[0.7rem] text-muted-foreground">{t("სტაჟიორი", "Intern")}</p>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <p className="max-w-44 truncate font-medium">{s.client_name}</p>
                          {s.service ? <p className="max-w-44 truncate text-xs text-muted-foreground">{s.service}</p> : null}
                          {duplicateNote(s)}
                        </TableCell>
                        <TableCell className="py-3 tabular-nums">
                          <a href={`tel:${s.client_phone.replace(/[^\d+]/g, "")}`} className="hover:underline">
                            {s.client_phone}
                          </a>
                        </TableCell>
                        <TableCell className="py-3 text-muted-foreground">{formatDate(s.created_at, { withTime: true })}</TableCell>
                        <TableCell className="py-3">{formatDay(s.referral_date)}</TableCell>
                        <TableCell className="max-w-56 py-3 text-xs whitespace-normal text-muted-foreground">
                          {s.notes || "—"}
                          {s.status === "rejected" && s.rejection_reason ? (
                            <p className="mt-1 text-red-700">
                              {t("უარის მიზეზი:", "Reason:")} {s.rejection_reason}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="py-3">
                          <SubmissionStatusBadge status={s.status} />
                        </TableCell>
                        <TableCell className="py-3 pr-6">{actions(s)}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile: cards */}
            <ul className="divide-y md:hidden">
              {visible.map((s) => {
                const who = people.get(s.employee_id)
                return (
                  <li key={s.id} className="space-y-3 px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{s.client_name}</p>
                        <a href={`tel:${s.client_phone.replace(/[^\d+]/g, "")}`} className="text-sm text-muted-foreground tabular-nums">
                          {s.client_phone}
                        </a>
                        {s.service ? <p className="text-xs text-muted-foreground">{s.service}</p> : null}
                      </div>
                      <SubmissionStatusBadge status={s.status} />
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <UserAvatar profile={who ?? null} className="size-6" />
                      <span className="truncate">{personName(who, deletedMember)}</span>
                      {who?.role === "intern" ? <span className="text-xs text-muted-foreground">· {t("სტაჟიორი", "Intern")}</span> : null}
                    </div>
                    <dl className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <dt className="text-muted-foreground">{t("გაგზავნილია", "Submitted")}</dt>
                        <dd>{formatDate(s.created_at, { withTime: true })}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">{t("მოყვანის თარიღი", "Referral date")}</dt>
                        <dd>{formatDay(s.referral_date)}</dd>
                      </div>
                    </dl>
                    {s.notes ? <p className="text-sm whitespace-pre-line text-foreground/80">{s.notes}</p> : null}
                    {s.status === "rejected" && s.rejection_reason ? (
                      <p className="text-xs text-red-700">
                        {t("უარის მიზეზი:", "Reason:")} {s.rejection_reason}
                      </p>
                    ) : null}
                    {duplicateNote(s)}
                    {actions(s, true)}
                  </li>
                )
              })}
            </ul>

            {ordered.length > visible.length ? (
              <div className="border-t px-5 py-3 text-center">
                <Button variant="ghost" size="sm" onClick={() => setLimit((n) => n + PAGE)}>
                  {t(`მეტის ჩვენება (${ordered.length - visible.length})`, `Show more (${ordered.length - visible.length})`)}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </AdminCard>

      <ConfirmDialog
        open={Boolean(toApprove)}
        onOpenChange={(open) => !open && setToApprove(null)}
        title={t(`დავადასტუროთ „${toApprove?.client_name ?? ""}“?`, `Approve "${toApprove?.client_name ?? ""}"?`)}
        description={t(
          `ადასტურებთ, რომ ეს კლიენტი მართლაც მოიყვანა თანამშრომელმა: ${personName(people.get(toApprove?.employee_id ?? ""), "—")}. მისი დადასტურებული კლიენტების რაოდენობა 1-ით გაიზრდება. ამ გადაწყვეტილების შეცვლა შემდეგ შეუძლებელია.`,
          `You confirm that ${personName(people.get(toApprove?.employee_id ?? ""), "—")} really brought in this client. Their approved client count goes up by 1. This decision can't be changed later.`
        )}
        confirmLabel={t("დადასტურება", "Approve")}
        destructive={false}
        onConfirm={approve}
      />
      <RejectDialog submission={toReject} onClose={() => setToReject(null)} onReject={reject} />
    </div>
  )
}
