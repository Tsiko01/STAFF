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

export function formatDate(value: string | Date, opts?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...opts,
  }).format(typeof value === "string" ? new Date(value) : value)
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

export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback
  if (typeof error === "string") return error
  if (typeof error === "object" && "message" in error && typeof error.message === "string") {
    const message = error.message
    if (/row-level security|permission denied/i.test(message)) {
      return "You don't have permission to do that."
    }
    if (/duplicate key|already exists/i.test(message)) {
      return "An item with that name already exists."
    }
    if (/failed to fetch|network/i.test(message)) {
      return "Can't reach the server. Check your connection and try again."
    }
    return message
  }
  return fallback
}
