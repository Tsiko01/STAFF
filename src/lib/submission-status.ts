import { CheckCircle2, Clock3, XCircle, type LucideIcon } from "lucide-react"

import type { Text } from "@/lib/i18n"
import type { SubmissionStatus } from "@/types/database"

/** Green = approved, orange = pending, red = rejected. Always paired with an icon and a label. */
export const STATUS_META: Record<
  SubmissionStatus,
  { label: Text; icon: LucideIcon; badge: string; swatch: string; text: string }
> = {
  approved: {
    label: ["დადასტურებული", "Approved"],
    icon: CheckCircle2,
    badge: "border-emerald-600/30 bg-emerald-50 text-emerald-800",
    swatch: "bg-emerald-600",
    text: "text-emerald-700",
  },
  pending: {
    label: ["ელოდება შემოწმებას", "Pending"],
    icon: Clock3,
    badge: "border-amber-500/40 bg-amber-50 text-amber-800",
    swatch: "bg-amber-500",
    text: "text-amber-700",
  },
  rejected: {
    label: ["უარყოფილი", "Rejected"],
    icon: XCircle,
    badge: "border-red-600/30 bg-red-50 text-red-700",
    swatch: "bg-red-500",
    text: "text-red-700",
  },
}

export const STATUS_ORDER: SubmissionStatus[] = ["approved", "pending", "rejected"]
