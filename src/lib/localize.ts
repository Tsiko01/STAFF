import type { Lang } from "@/lib/i18n"
import type {
  AppNotification,
  CompanyInfo,
  MessageCategory,
  MessageTemplate,
  PaymentOption,
  PricingPackage,
} from "@/types/database"

// Admin-entered content is stored in Georgian with optional *_en columns. These
// return the row with its display fields swapped to English when the site is in
// English and an English version exists, so pages can keep rendering `row.title`.

function pick<T extends string | string[]>(lang: Lang, ka: T, en: T | null | undefined): T {
  return lang === "en" && en != null && en.length > 0 ? en : ka
}

export function localizeCategory(c: MessageCategory, lang: Lang): MessageCategory {
  return { ...c, name: pick(lang, c.name, c.name_en) }
}

export function localizeTemplate(t: MessageTemplate, lang: Lang): MessageTemplate {
  return {
    ...t,
    title: pick(lang, t.title, t.title_en),
    description: pick(lang, t.description, t.description_en),
    content: pick(lang, t.content, t.content_en),
  }
}

export function localizePackage(p: PricingPackage, lang: Lang): PricingPackage {
  return {
    ...p,
    name: pick(lang, p.name, p.name_en),
    description: pick(lang, p.description, p.description_en),
    price_label: pick(lang, p.price_label, p.price_label_en),
    features: pick(lang, p.features, p.features_en),
    page_count: pick(lang, p.page_count, p.page_count_en),
    languages: pick(lang, p.languages, p.languages_en),
    additional_services: pick(lang, p.additional_services, p.additional_services_en),
    payment_conditions: pick(lang, p.payment_conditions, p.payment_conditions_en),
    additional_notes: pick(lang, p.additional_notes, p.additional_notes_en),
  }
}

export function localizePaymentOption(o: PaymentOption, lang: Lang): PaymentOption {
  return { ...o, title: pick(lang, o.title, o.title_en), description: pick(lang, o.description, o.description_en) }
}

export function localizeCompanyInfo(i: CompanyInfo, lang: Lang): CompanyInfo {
  return { ...i, title: pick(lang, i.title, i.title_en), content: pick(lang, i.content, i.content_en) }
}

/** Notifications are written by the database in Georgian, with English in title_en / body_en. */
export function localizeNotification(n: AppNotification, lang: Lang): Pick<AppNotification, "title" | "body"> {
  return { title: pick(lang, n.title, n.title_en), body: pick(lang, n.body, n.body_en) }
}
