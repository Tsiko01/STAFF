import { useState } from "react"
import { MessageSquareWarning, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { SubmissionStatusBadge } from "@/components/clients/submission-status"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { Button } from "@/components/ui/button"
import { useWithdrawSubmission } from "@/lib/data"
import { errorMessage, formatDate, formatDay } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import type { ClientSubmission } from "@/types/database"

/** One person's submissions with status, dates and (when rejected) the reason. */
export function SubmissionList({
  submissions,
  allowWithdraw = false,
  className,
}: {
  submissions: ClientSubmission[]
  allowWithdraw?: boolean
  className?: string
}) {
  const t = useT()
  const withdraw = useWithdrawSubmission()
  const [toWithdraw, setToWithdraw] = useState<ClientSubmission | null>(null)

  const confirmWithdraw = async () => {
    if (!toWithdraw) return
    try {
      await withdraw.mutateAsync(toWithdraw.id)
      toast.success(t(`„${toWithdraw.client_name}“ გაუქმდა`, `"${toWithdraw.client_name}" withdrawn`))
    } catch (err) {
      toast.error(t("განაცხადის გაუქმება ვერ მოხერხდა", "Couldn't withdraw the submission"), { description: errorMessage(err) })
      throw err
    }
  }

  return (
    <>
      <ul className={cn("divide-y rounded-2xl border bg-card", className)}>
        {submissions.map((s) => (
          <li key={s.id} className="px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
              <div className="min-w-0">
                <p className="truncate font-medium">{s.client_name}</p>
                <p className="text-sm text-muted-foreground">
                  <span className="tabular-nums">{s.client_phone}</span>
                  {s.service ? <> · {s.service}</> : null}
                </p>
              </div>
              <SubmissionStatusBadge status={s.status} />
            </div>
            <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <div className="flex gap-1">
                <dt>{t("მოყვანის თარიღი:", "Referred:")}</dt>
                <dd className="font-medium text-foreground/80">{formatDay(s.referral_date)}</dd>
              </div>
              <div className="flex gap-1">
                <dt>{t("გაგზავნილია:", "Submitted:")}</dt>
                <dd className="font-medium text-foreground/80">{formatDate(s.created_at, { withTime: true })}</dd>
              </div>
              {s.reviewed_at ? (
                <div className="flex gap-1">
                  <dt>{t("განხილულია:", "Reviewed:")}</dt>
                  <dd className="font-medium text-foreground/80">{formatDate(s.reviewed_at, { withTime: true })}</dd>
                </div>
              ) : null}
            </dl>
            {s.notes ? <p className="mt-2 text-sm whitespace-pre-line text-foreground/80">{s.notes}</p> : null}
            {s.status === "rejected" ? (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-600/20 bg-red-50 px-3 py-2 text-sm text-red-800">
                <MessageSquareWarning className="mt-0.5 size-4 shrink-0" />
                <p>
                  <span className="font-semibold">{t("უარის მიზეზი:", "Rejection reason:")}</span>{" "}
                  {s.rejection_reason || t("მიზეზი არ არის მითითებული.", "No reason given.")}
                </p>
              </div>
            ) : null}
            {allowWithdraw && s.status === "pending" ? (
              <div className="mt-2">
                <Button variant="ghost" size="xs" className="-ml-2 text-muted-foreground" onClick={() => setToWithdraw(s)}>
                  <Undo2 data-icon="inline-start" />
                  {t("გაუქმება", "Withdraw")}
                </Button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={Boolean(toWithdraw)}
        onOpenChange={(open) => !open && setToWithdraw(null)}
        title={t(`გავაუქმოთ „${toWithdraw?.client_name ?? ""}“?`, `Withdraw "${toWithdraw?.client_name ?? ""}"?`)}
        description={t(
          "განაცხადი წაიშლება და ადმინისტრატორი მას აღარ განიხილავს.",
          "The submission will be deleted and an administrator won't review it."
        )}
        confirmLabel={t("გაუქმება", "Withdraw")}
        onConfirm={confirmWithdraw}
      />
    </>
  )
}
