import { Badge } from "@/components/ui/badge"
import { useT } from "@/lib/i18n"
import { STATUS_META } from "@/lib/submission-status"
import { cn } from "@/lib/utils"
import type { SubmissionStatus } from "@/types/database"

export function SubmissionStatusBadge({ status, className }: { status: SubmissionStatus; className?: string }) {
  const t = useT()
  const meta = STATUS_META[status]
  const Icon = meta.icon
  return (
    <Badge variant="outline" className={cn("gap-1", meta.badge, className)}>
      <Icon />
      {t(...meta.label)}
    </Badge>
  )
}
