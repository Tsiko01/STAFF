import { Languages, Pencil, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export function AdminCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string
  description?: React.ReactNode
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn("rounded-2xl border bg-card", className)}>
      <div className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="min-w-0">
          <h2 className="font-semibold">{title}</h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div>{children}</div>
    </section>
  )
}

export function RowActions({
  label,
  onEdit,
  onDelete,
}: {
  label: string
  onEdit: () => void
  onDelete: () => void
}) {
  const t = useT()
  return (
    <div className="flex items-center justify-end gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" onClick={onEdit} aria-label={`${t("რედაქტირება", "Edit")}: ${label}`}>
            <Pencil />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t("რედაქტირება", "Edit")}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onDelete}
            aria-label={`${t("წაშლა", "Delete")}: ${label}`}
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          >
            <Trash2 />
          </Button>
        </TooltipTrigger>
        <TooltipContent>{t("წაშლა", "Delete")}</TooltipContent>
      </Tooltip>
    </div>
  )
}

export function ListSkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-1/5" />
          <Skeleton className="ml-auto h-4 w-16" />
        </div>
      ))}
    </div>
  )
}

/** Groups the English fields of an editor form; empty fields fall back to the Georgian text. */
export function EnglishFields({ children }: { children: React.ReactNode }) {
  const t = useT()
  return (
    <fieldset className="grid gap-4 rounded-xl border border-dashed border-sky-600/30 bg-sky-50/40 p-4">
      <legend className="flex items-center gap-1.5 px-1.5 text-sm font-semibold">
        <Languages className="size-4 text-sky-700" />
        {t("ინგლისური ვერსია", "English version")}
      </legend>
      <p className="-mt-2 text-xs text-muted-foreground">
        {t(
          "ჩანს, როცა საიტი ინგლისურ ენაზეა. ცარიელი ველის ნაცვლად ქართული ტექსტი გამოჩნდება.",
          "Shown when the site is in English. Empty fields show the Georgian text instead."
        )}
      </p>
      {children}
    </fieldset>
  )
}

/** Small state helper for "open a dialog for this item / for a new item". */
export type EditorState<T> = { open: false } | { open: true; item: T | null }
