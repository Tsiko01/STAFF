import type { LucideIcon } from "lucide-react"

import { useCountUp } from "@/hooks/use-count-up"
import { cn } from "@/lib/utils"

/** Numbers count up into place (motion preview); anything else renders as-is. */
function TileValue({ value }: { value: React.ReactNode }) {
  const numeric = typeof value === "number" ? value : 0
  const count = useCountUp<HTMLParagraphElement>(numeric)
  return (
    <p ref={count.ref} className="mt-1 font-display text-4xl leading-none tracking-tight tabular-nums">
      {typeof value === "number" ? count.value : value}
    </p>
  )
}

export function StatTile({
  label,
  value,
  note,
  icon: Icon,
  tone,
  highlight,
}: {
  label: string
  value: React.ReactNode
  note?: React.ReactNode
  icon?: LucideIcon
  /** Icon colour class, e.g. a status colour. The number itself stays in text ink. */
  tone?: string
  highlight?: boolean
}) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4 sm:p-5", highlight && "border-lumen/60 bg-lumen-soft/60")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        {Icon ? <Icon className={cn("size-3.5 shrink-0", tone)} /> : null}
        <span className="truncate">{label}</span>
      </p>
      <TileValue value={value} />
      {note ? <div className="mt-2 text-xs text-muted-foreground">{note}</div> : null}
    </div>
  )
}
