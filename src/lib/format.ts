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

/** Georgian groups thousands with a space ("1 800"), English with a comma ("1,800"). */
function groupDigits(text: string) {
  return getLang() === "en" ? text : text.replace(/,/g, "\u00a0")
}

export function formatPrice(amount: number, currency: string) {
  try {
    return groupDigits(priceFormatter(amount, currency).format(amount))
  } catch {
    return `${amount.toLocaleString("en-US")} ${currency}`
  }
}

/** Splits a price into its currency symbol and number, e.g. { symbol: "₾", value: "1,800" }. */
export function priceParts(amount: number, currency: string) {
  try {
    const parts = priceFormatter(amount, currency).formatToParts(amount)
    const symbol = parts.find((p) => p.type === "currency")?.value ?? currency
    const value = groupDigits(
      parts
        .filter((p) => p.type !== "currency" && p.type !== "literal")
        .map((p) => p.value)
        .join("")
    )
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

const TBILISI_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tbilisi",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
})

/** The calendar day (YYYY-MM-DD) of a moment in Georgian time — the database's day boundary. */
export function tbilisiDay(value: string | Date) {
  return TBILISI_DAY.format(typeof value === "string" ? new Date(value) : value)
}

/** Today's date in Georgia as YYYY-MM-DD. */
export function tbilisiToday() {
  return tbilisiDay(new Date())
}

/** Parses a YYYY-MM-DD date as a local calendar day (no time-zone shift). */
export function parseDay(value: string) {
  const [y, m, d] = value.split("-").map(Number)
  return new Date(y, m - 1, d)
}

/** Formats a YYYY-MM-DD calendar day, e.g. "4 დეკ. 2026" / "4 Dec 2026". */
export function formatDay(value: string) {
  return formatDate(parseDay(value))
}

/** YYYY-MM-DD that is `days` before `from` (also YYYY-MM-DD). */
export function shiftDay(from: string, days: number) {
  const d = parseDay(from)
  d.setDate(d.getDate() + days)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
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

/**
 * True when the database doesn't have a table, view, function or column the app
 * asks for, i.e. a migration hasn't been applied yet. Retrying can't fix that.
 * PGRST205 = unknown table/view, PGRST202 = unknown function, PGRST204 /
 * 42703 = unknown column, 42P01 = unknown relation, 42883 = unknown function.
 */
export function isSchemaMissing(error: unknown) {
  if (!error || typeof error !== "object") return false
  const { code, message } = error as { code?: unknown; message?: unknown }
  if (typeof code === "string" && ["PGRST205", "PGRST202", "PGRST204", "42703", "42P01", "42883"].includes(code)) return true
  return (
    typeof message === "string" &&
    /could not find the (table|function|.* column)|relation .* does not exist|column .* does not exist|function .* does not exist/i.test(
      message
    )
  )
}

export function errorMessage(error: unknown, fallback?: string) {
  fallback ??= tr("რაღაც შეცდომა მოხდა. სცადეთ თავიდან.", "Something went wrong. Please try again.")
  if (!error) return fallback
  // Messages from the server or Google are in English; Georgian mode shows a Georgian one.
  if (typeof error === "string") return getLang() === "en" ? error : fallback
  if (typeof error === "object" && "message" in error && typeof error.message === "string") {
    const message = error.message
    // Intern decisions (decide_intern) raise Georgian messages.
    if (/გადაწყვეტილების მიღება მხოლოდ ადმინისტრატორს/.test(message)) {
      return tr("გადაწყვეტილების მიღება მხოლოდ ადმინისტრატორს შეუძლია.", "Only an administrator can make this decision.")
    }
    if (/სტაჟიორი არ არის/.test(message)) {
      return tr("ეს მომხმარებელი სტაჟიორი არ არის.", "This user isn't an intern.")
    }
    const trialDays = /სტაჟირების (\d+) დღე ჯერ არ დასრულებულა/.exec(message)
    if (trialDays) {
      return tr(
        `სტაჟირების ${trialDays[1]} დღე ჯერ არ დასრულებულა.`,
        `The ${trialDays[1]}-day internship hasn't ended yet.`
      )
    }
    const fromDay = /გადაწყვეტილების მიღება შესაძლებელია სტაჟირების ბოლო \((\d+)-ე\) დღიდან/.exec(message)
    if (fromDay) {
      return tr(
        `გადაწყვეტილების მიღება შესაძლებელია სტაჟირების ბოლო (${fromDay[1]}-ე) დღიდან.`,
        `A decision can be made from the last (day ${fromDay[1]}) of the internship.`
      )
    }
    if (/გადაწყვეტილება უკვე მიღებულია/.test(message)) {
      return tr("ამ სტაჟირებაზე გადაწყვეტილება უკვე მიღებულია.", "A decision has already been made for this internship.")
    }
    // Member deletion (delete_member).
    if (/წევრის წაშლა მხოლოდ ადმინისტრატორს/.test(message)) {
      return tr("წევრის წაშლა მხოლოდ ადმინისტრატორს შეუძლია.", "Only an administrator can delete members.")
    }
    if (/საკუთარი ანგარიშის წაშლა/.test(message)) {
      return tr("საკუთარი ანგარიშის წაშლა შეუძლებელია.", "You can't delete your own account.")
    }
    if (/უკვე წაშლილია/.test(message)) {
      return tr("წევრი ვერ მოიძებნა ან უკვე წაშლილია.", "Member not found or already deleted.")
    }
    // Email management (retry_email_notifications / email_delivery_series).
    if (/ელფოსტის ხელახლა გაგზავნა მხოლოდ ადმინისტრატორს/.test(message)) {
      return tr("ელფოსტის ხელახლა გაგზავნა მხოლოდ ადმინისტრატორს შეუძლია.", "Only an administrator can resend emails.")
    }
    if (/მხოლოდ წარუმატებელი ელფოსტისთვის/.test(message)) {
      return tr("ხელახლა გაგზავნა შესაძლებელია მხოლოდ წარუმატებელი ელფოსტისთვის.", "Only failed emails can be resent.")
    }
    if (/შინაარსი უკვე მოძველებულია/.test(message)) {
      return tr(
        "ამ ელფოსტის შინაარსი უკვე მოძველებულია და ხელახლა აღარ გაიგზავნება.",
        "This email is out of date and won't be sent again."
      )
    }
    if (/საჭიროა სულ მცირე 1 კლიენტი/.test(message)) {
      return tr(
        "ბიზნესში დასატოვებლად საჭიროა სულ მცირე 1 კლიენტი.",
        "At least 1 client is required to keep the intern on the team."
      )
    }
    // Client submissions (migration 20261204000700) raise Georgian messages.
    if (/კლიენტის განხილვა მხოლოდ ადმინისტრატორს/.test(message)) {
      return tr("კლიენტის განხილვა მხოლოდ ადმინისტრატორს შეუძლია.", "Only an administrator can review clients.")
    }
    if (/სხვისი ანალიტიკის ნახვა/.test(message)) {
      return tr("სხვისი ანალიტიკის ნახვა მხოლოდ ადმინისტრატორს შეუძლია.", "Only an administrator can view someone else's analytics.")
    }
    if (/უკვე განხილულია/.test(message)) {
      return tr("ეს განაცხადი უკვე განხილულია.", "This submission has already been reviewed.")
    }
    if (/განაცხადი ვერ მოიძებნა/.test(message)) {
      return tr("განაცხადი ვერ მოიძებნა.", "Submission not found.")
    }
    if (/საკუთარი განაცხადის განხილვა/.test(message)) {
      return tr("საკუთარი განაცხადის განხილვა შეუძლებელია.", "You can't review your own submission.")
    }
    const approvedFor = /ეს კლიენტი უკვე დადასტურებულია \((.*)\)/.exec(message)
    if (approvedFor) {
      return tr(
        `ეს კლიენტი (იგივე ტელეფონის ნომრით) უკვე დადასტურებულია: ${approvedFor[1]}.`,
        `This client (same phone number) is already approved for ${approvedFor[1]}.`
      )
    }
    if (/client_submissions_approved_phone_key/.test(message)) {
      return tr("ეს კლიენტი უკვე დადასტურებულია.", "This client has already been approved.")
    }
    if (/ეს კლიენტი უკვე გაქვთ დარეგისტრირებული|client_submissions_open_per_employee_key/.test(message)) {
      return tr(
        "ამ ტელეფონის ნომრით კლიენტი უკვე გაქვთ დარეგისტრირებული.",
        "You've already registered a client with this phone number."
      )
    }
    if (/მომავალში ვერ იქნება/.test(message)) {
      return tr("კლიენტის მოყვანის თარიღი მომავალში ვერ იქნება.", "The referral date can't be in the future.")
    }
    if (/ერთ წელზე ძველი/.test(message)) {
      return tr("კლიენტის მოყვანის თარიღი ერთ წელზე ძველი ვერ იქნება.", "The referral date can't be more than a year ago.")
    }
    if (/client_submissions_phone_digits/.test(message)) {
      return tr("შეიყვანეთ სწორი ტელეფონის ნომერი (6–20 ციფრი).", "Enter a valid phone number (6–20 digits).")
    }
    if (/უარის მიზეზი ძალიან გრძელია/.test(message)) {
      return tr("უარის მიზეზი ძალიან გრძელია.", "The rejection reason is too long.")
    }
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
    if (/jwt|session|not authenticated|invalid.*token|refresh token/i.test(message)) {
      return tr("სესია ამოიწურა. გთხოვთ, თავიდან შეხვიდეთ.", "Your session has expired. Please sign in again.")
    }
    if (/violates check constraint|value too long|invalid input/i.test(message)) {
      return tr(
        "შეყვანილი მონაცემები არასწორია ან ძალიან გრძელია. შეამოწმეთ ველები და სცადეთ თავიდან.",
        "Some of the entered data is invalid or too long. Check the fields and try again."
      )
    }
    if (
      /column .* does not exist|could not find the .* column|could not find the (table|function)|relation .* does not exist|schema cache/i.test(
        message
      )
    ) {
      return tr(
        "მონაცემთა ბაზა არ არის განახლებული. სთხოვეთ ადმინისტრატორს უახლესი მიგრაციის გაშვება.",
        "The database isn't up to date. Ask an administrator to run the latest migration."
      )
    }
    return getLang() === "en" ? message : fallback
  }
  return fallback
}
