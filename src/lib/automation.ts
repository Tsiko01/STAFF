import { monthName, tbilisiDay } from "@/lib/format"
import type { Text } from "@/lib/i18n"
import type { EmailStatus, EmailType } from "@/types/database"

export const EMAIL_STATUS_LABEL: Record<EmailStatus, Text> = {
  sent: ["გაიგზავნა", "Sent"],
  pending: ["რიგშია", "Pending"],
  processing: ["იგზავნება", "Processing"],
  failed: ["ვერ გაიგზავნა", "Failed"],
  skipped: ["გამოტოვებული", "Skipped"],
}

export const EMAIL_TYPE_LABEL: Record<EmailType, Text> = {
  intern_daily: ["სტაჟიორის დღიური შეხსენება", "Intern daily reminder"],
  intern_approved: ["სტაჟირება დადასტურდა", "Internship approved"],
  intern_rejected: ["სტაჟირება უარყოფილია", "Internship rejected"],
  intern_awaiting_decision: ["საჭიროა გადაწყვეტილება (ადმინს)", "Decision needed (to admin)"],
  employee_monthly_reminder: ["ყოველთვიური მიზნის შეხსენება", "Monthly target reminder"],
  employee_target_met: ["თვის მიზანი შესრულდა", "Monthly target met"],
}

/** "დეკ 2026" / "Dec 2026" for a YYYY-MM-01 date. */
export function monthLabel(monthStart: string) {
  const [y, m] = monthStart.split("-").map(Number)
  return `${monthName(m - 1)} ${y}`
}

/** YYYY-MM-01 of the current month in Georgian time (the database's month boundary). */
export function currentMonthStart(now = new Date()) {
  return `${tbilisiDay(now).slice(0, 7)}-01`
}

/** Days left in the month that starts on `monthStart`, today (Georgian time) included. */
export function daysLeftInMonth(monthStart: string, now = new Date()) {
  const [y, m] = monthStart.split("-").map(Number)
  const [ty, tm, td] = tbilisiDay(now).split("-").map(Number)
  return Math.max(0, Math.round((Date.UTC(y, m, 1) - Date.UTC(ty, tm - 1, td)) / 86_400_000))
}
