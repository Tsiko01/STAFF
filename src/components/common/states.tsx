import { AlertTriangle, DatabaseZap, RotateCw, type LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { errorMessage, isSchemaMissing } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/60 px-6 py-14 text-center",
        className
      )}
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-lumen-soft text-lumen-strong ring-1 ring-lumen/30">
        <Icon className="size-5" />
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  )
}

export function ErrorState({
  error,
  onRetry,
  title,
  className,
}: {
  error: unknown
  onRetry?: () => void
  title?: string
  className?: string
}) {
  const t = useT()
  if (isSchemaMissing(error)) return <DatabaseUpdateNotice onRetry={onRetry} className={className} />
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-destructive/20 bg-destructive/[0.03] px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-5" />
      </div>
      <h3 className="text-base font-semibold">
        {title ?? t("ამ განყოფილების ჩატვირთვა ვერ მოხერხდა", "This section couldn't be loaded")}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{errorMessage(error)}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          <RotateCw data-icon="inline-start" />
          {t("თავიდან ცდა", "Try again")}
        </Button>
      ) : null}
    </div>
  )
}

/**
 * Shown instead of an error when the database doesn't have what a section needs
 * yet (a migration hasn't been applied). Nothing is broken and no data is lost,
 * so it's calm rather than red. `compact` is a one-line banner above content
 * that still works.
 */
export function DatabaseUpdateNotice({
  onRetry,
  compact = false,
  feature,
  className,
}: {
  onRetry?: () => void
  compact?: boolean
  /** Names what's unavailable, e.g. "Deleting members". */
  feature?: string
  className?: string
}) {
  const t = useT()
  const title = feature
    ? `${feature}: ${t("საჭიროა მონაცემთა ბაზის განახლება", "database update required")}`
    : t("საჭიროა მონაცემთა ბაზის განახლება", "Database update required")
  const body = compact && !feature
    ? t(
        "ამ გვერდის ნაწილისთვის საჭირო ცვლილებები (მიგრაციები) მონაცემთა ბაზაში ჯერ არ არის გაშვებული, ამიტომ ის დროებით დამალულია. არსებული მონაცემები უსაფრთხოდაა, დანარჩენი ჩვეულებრივ მუშაობს.",
        "Part of this page needs database changes (migrations) that haven't been applied yet, so it's hidden for now. Existing data is safe and everything else works as usual."
      )
    : t(
    "ამ ფუნქციისთვის საჭირო ცვლილებები (მიგრაციები) მონაცემთა ბაზაში ჯერ არ არის გაშვებული. არსებული მონაცემები უსაფრთხოდაა, დანარჩენი განყოფილებები ჩვეულებრივ მუშაობს.",
    "The database changes (migrations) this feature needs haven't been applied yet. Existing data is safe and the other sections work as usual."
  )
  if (compact) {
    return (
      <div
        role="status"
        className={cn("flex items-start gap-3 rounded-2xl border border-lumen/40 bg-lumen-soft/50 px-4 py-3 text-sm", className)}
      >
        <DatabaseZap className="mt-0.5 size-4 shrink-0 text-lumen-strong" />
        <p className="min-w-0 leading-relaxed">
          <span className="font-semibold">{title}.</span> <span className="text-muted-foreground">{body}</span>
        </p>
      </div>
    )
  }
  return (
    <div
      role="status"
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/60 px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-lumen-soft text-lumen-strong ring-1 ring-lumen/30">
        <DatabaseZap className="size-5" />
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted-foreground">{body}</p>
      {onRetry ? (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          <RotateCw data-icon="inline-start" />
          {t("თავიდან შემოწმება", "Check again")}
        </Button>
      ) : null}
    </div>
  )
}
