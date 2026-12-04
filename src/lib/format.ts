import { getLang, tr } from "@/lib/i18n"

function priceFormatter(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    currencyDisplay: currency === "GEL" ? "narrowSymbol" : "symbol",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  })
}

export function formatPrice(amount: number, currency: string) {
  try {
    return priceFormatter(amount, currency).format(amount)
  } catch {
    return `${amount.toLocaleString("en-US")} ${currency}`
  }
}

/** Splits a price into its currency symbol and number, e.g. { symbol: "₾", value: "1,800" }. */
export function priceParts(amount: number, currency: string) {
  try {
    const parts = priceFormatter(amount, currency).formatToParts(amount)
    const symbol = parts.find((p) => p.type === "currency")?.value ?? currency
    const value = parts
      .filter((p) => p.type !== "currency" && p.type !== "literal")
      .map((p) => p.value)
      .join("")
    const symbolFirst = parts.findIndex((p) => p.type === "currency") < parts.findIndex((p) => p.type === "integer")
    return { symbol, value, symbolFirst }
  } catch {
    return { symbol: currency, value: amount.toLocaleString("en-US"), symbolFirst: false }
  }
}

// Spelled out by hand: not every browser ships Georgian locale data for Intl.
export const KA_MONTHS = ["იან", "თებ", "მარ", "აპრ", "მაი", "ივნ", "ივლ", "აგვ", "სექ", "ოქტ", "ნოე", "დეკ"]
export const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** Short month name in the current language. */
export function monthName(month: number) {
  return (getLang() === "en" ? EN_MONTHS : KA_MONTHS)[month]
}

/** e.g. "4 დეკ. 2026" / "4 Dec 2026", or "4 დეკ. 2026, 09:05" with `withTime`. */
export function formatDate(value: string | Date, { withTime = false } = {}) {
  const d = typeof value === "string" ? new Date(value) : value
  const date =
    getLang() === "en"
      ? `${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`
      : `${d.getDate()} ${KA_MONTHS[d.getMonth()]}. ${d.getFullYear()}`
  if (!withTime) return date
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date}, ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function initials(name: string | null | undefined, fallback = "L") {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return fallback
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase()
}

export function firstName(name: string | null | undefined) {
  return (name ?? "").trim().split(/\s+/)[0] || ""
}

/** Splits admin input (one item per line, optionally comma-separated) into a clean list. */
export function toList(value: string, { commas = false } = {}) {
  return value
    .split(commas ? /\r?\n|,/ : /\r?\n/)
    .map((item) => item.replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean)
}

export function errorMessage(error: unknown, fallback?: string) {
  fallback ??= tr("რაღაც შეცდომა მოხდა. სცადეთ თავიდან.", "Something went wrong. Please try again.")
  if (!error) return fallback
  if (typeof error === "string") return error
  if (typeof error === "object" && "message" in error && typeof error.message === "string") {
    const message = error.message
    if (/row-level security|permission denied/i.test(message)) {
      return tr("ამის გაკეთების უფლება არ გაქვთ.", "You don't have permission to do that.")
    }
    if (/only administrators can change roles/i.test(message)) {
      return tr("როლების შეცვლა მხოლოდ ადმინისტრატორებს შეუძლიათ.", "Only administrators can change roles.")
    }
    if (/profile field cannot be changed/i.test(message)) {
      return tr("პროფილის ამ ველის შეცვლა შეუძლებელია.", "This profile field can't be changed.")
    }
    if (/at least one administrator/i.test(message)) {
      return tr(
        "LUMEN-ს სულ მცირე ერთი ადმინისტრატორი უნდა ჰყავდეს.",
        "LUMEN must always have at least one administrator."
      )
    }
    if (/duplicate key|already exists/i.test(message)) {
      return tr("ამ სახელით ჩანაწერი უკვე არსებობს.", "An entry with this name already exists.")
    }
    if (/failed to fetch|network/i.test(message)) {
      return tr(
        "სერვერთან დაკავშირება ვერ მოხერხდა. შეამოწმეთ ინტერნეტი და სცადეთ თავიდან.",
        "Couldn't reach the server. Check your internet connection and try again."
      )
    }
    return message
  }
  return fallback
}
