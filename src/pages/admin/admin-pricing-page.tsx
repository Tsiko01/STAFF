import { useState } from "react"
import { CreditCard, Loader2, Package, PackagePlus, Plus, Star } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, EnglishFields, ListSkeletonRows, RowActions, type EditorState } from "@/components/admin/admin-ui"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { FormField } from "@/components/common/form-field"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useDeleteRow, usePackages, usePaymentOptions, useSaveRow } from "@/lib/data"
import { errorMessage, formatPrice, toList } from "@/lib/format"
import { useLang, useT } from "@/lib/i18n"
import { localizePackage, localizePaymentOption } from "@/lib/localize"
import type { PaymentOption, PricingPackage } from "@/types/database"

const CURRENCIES = ["GEL", "USD", "EUR"]

// -----------------------------------------------------------------------------
// Package editor (sheet — many fields)
// -----------------------------------------------------------------------------

type PackageForm = {
  name: string
  description: string
  price: string
  currency: string
  priceLabel: string
  pageCount: string
  languages: string
  features: string
  additionalServices: string
  paymentConditions: string
  additionalNotes: string
  nameEn: string
  descriptionEn: string
  priceLabelEn: string
  pageCountEn: string
  languagesEn: string
  featuresEn: string
  additionalServicesEn: string
  paymentConditionsEn: string
  additionalNotesEn: string
  isFeatured: boolean
  sortOrder: string
}

const emptyPackage: PackageForm = {
  name: "",
  description: "",
  price: "",
  currency: "GEL",
  priceLabel: "",
  pageCount: "",
  languages: "",
  features: "",
  additionalServices: "",
  paymentConditions: "",
  additionalNotes: "",
  nameEn: "",
  descriptionEn: "",
  priceLabelEn: "",
  pageCountEn: "",
  languagesEn: "",
  featuresEn: "",
  additionalServicesEn: "",
  paymentConditionsEn: "",
  additionalNotesEn: "",
  isFeatured: false,
  sortOrder: "0",
}

function PackageSheet({
  state,
  onClose,
  nextSortOrder,
}: {
  state: EditorState<PricingPackage>
  onClose: () => void
  nextSortOrder: number
}) {
  const save = useSaveRow("pricing_packages")
  const t = useT()
  const lang = useLang()
  const item = state.open ? state.item : null
  const [form, setForm] = useState<PackageForm>(emptyPackage)
  const [errors, setErrors] = useState<Partial<Record<keyof PackageForm, string>>>({})

  // Reset the form each time the dialog opens (not on background refreshes).
  const [wasOpen, setWasOpen] = useState(false)
  if (state.open !== wasOpen) {
    setWasOpen(state.open)
    if (state.open) {
      setErrors({})
      setForm(
        item
          ? {
              name: item.name,
              description: item.description,
              price: String(item.price),
              currency: item.currency,
              priceLabel: item.price_label,
              pageCount: item.page_count,
              languages: item.languages.join(", "),
              features: item.features.join("\n"),
              additionalServices: item.additional_services.join("\n"),
              paymentConditions: item.payment_conditions,
              additionalNotes: item.additional_notes,
              nameEn: item.name_en ?? "",
              descriptionEn: item.description_en ?? "",
              priceLabelEn: item.price_label_en ?? "",
              pageCountEn: item.page_count_en ?? "",
              languagesEn: (item.languages_en ?? []).join(", "),
              featuresEn: (item.features_en ?? []).join("\n"),
              additionalServicesEn: (item.additional_services_en ?? []).join("\n"),
              paymentConditionsEn: item.payment_conditions_en ?? "",
              additionalNotesEn: item.additional_notes_en ?? "",
              isFeatured: item.is_featured,
              sortOrder: String(item.sort_order),
            }
          : { ...emptyPackage, priceLabel: "ერთჯერადად", priceLabelEn: "one-time", sortOrder: String(nextSortOrder) }
      )
    }
  }

  const set = <K extends keyof PackageForm>(key: K, value: PackageForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const price = Number(form.price.replace(",", "."))
    const next: typeof errors = {}
    if (!form.name.trim()) next.name = t("მიუთითეთ პაკეტის სახელი.", "Enter a package name.")
    if (form.price.trim() === "" || !Number.isFinite(price) || price < 0)
      next.price = t("შეიყვანეთ ფასი (0 ან მეტი).", "Enter a price (0 or more).")
    if (form.description.length > 600) next.description = t("გამოიყენეთ მაქსიმუმ 600 სიმბოლო.", "Use at most 600 characters.")
    if (form.paymentConditions.length > 2000)
      next.paymentConditions = t("გამოიყენეთ მაქსიმუმ 2 000 სიმბოლო.", "Use at most 2,000 characters.")
    if (form.additionalNotes.length > 2000)
      next.additionalNotes = t("გამოიყენეთ მაქსიმუმ 2 000 სიმბოლო.", "Use at most 2,000 characters.")
    if (form.descriptionEn.length > 600) next.descriptionEn = t("გამოიყენეთ მაქსიმუმ 600 სიმბოლო.", "Use at most 600 characters.")
    if (form.paymentConditionsEn.length > 2000)
      next.paymentConditionsEn = t("გამოიყენეთ მაქსიმუმ 2 000 სიმბოლო.", "Use at most 2,000 characters.")
    if (form.additionalNotesEn.length > 2000)
      next.additionalNotesEn = t("გამოიყენეთ მაქსიმუმ 2 000 სიმბოლო.", "Use at most 2,000 characters.")
    setErrors(next)
    if (Object.keys(next).length) return

    try {
      await save.mutateAsync({
        id: item?.id,
        values: {
          name: form.name.trim(),
          description: form.description.trim(),
          price: Math.round(price * 100) / 100,
          currency: form.currency,
          price_label: form.priceLabel.trim(),
          page_count: form.pageCount.trim(),
          languages: toList(form.languages, { commas: true }),
          features: toList(form.features),
          additional_services: toList(form.additionalServices),
          payment_conditions: form.paymentConditions.trim(),
          additional_notes: form.additionalNotes.trim(),
          name_en: form.nameEn.trim(),
          description_en: form.descriptionEn.trim(),
          price_label_en: form.priceLabelEn.trim(),
          page_count_en: form.pageCountEn.trim(),
          languages_en: toList(form.languagesEn, { commas: true }),
          features_en: toList(form.featuresEn),
          additional_services_en: toList(form.additionalServicesEn),
          payment_conditions_en: form.paymentConditionsEn.trim(),
          additional_notes_en: form.additionalNotesEn.trim(),
          is_featured: form.isFeatured,
          sort_order: Number.parseInt(form.sortOrder, 10) || 0,
        },
      })
      toast.success(item ? t("პაკეტი განახლდა", "Package updated") : t("პაკეტი შეიქმნა", "Package created"), {
        description: t("თანამშრომლები უკვე ხედავენ განახლებულ ფასებს.", "Staff can already see the updated prices."),
      })
      onClose()
    } catch (err) {
      toast.error(t("პაკეტის შენახვა ვერ მოხერხდა", "Couldn't save package"), { description: errorMessage(err) })
    }
  }

  return (
    <Sheet open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader className="border-b">
            <SheetTitle>{item ? `${t("რედაქტირება", "Edit")}: ${localizePackage(item, lang).name}` : t("ფასის ახალი პაკეტი", "New pricing package")}</SheetTitle>
            <SheetDescription>
              {t(
                "ჩანს ყველა თანამშრომლისთვის გვერდზე „ფასები და გადახდები“.",
                'Visible to all staff on the "Pricing & payments" page.'
              )}
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
            <div className="grid gap-5">
              <FormField label={t("პაკეტის სახელი", "Package name")} htmlFor="pkg-name" error={errors.name}>
                <Input
                  id="pkg-name"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder={t("მაგ. ბიზნესი", "e.g. Business")}
                  maxLength={120}
                  aria-invalid={Boolean(errors.name)}
                />
              </FormField>
              <FormField label={t("მოკლე აღწერა", "Short description")} htmlFor="pkg-description" optional error={errors.description}>
                <Input
                  id="pkg-description"
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder={t("ვისთვისაა ეს პაკეტი?", "Who is this package for?")}
                  maxLength={600}
                />
              </FormField>

              <div className="grid grid-cols-[1fr_7rem] gap-3">
                <FormField label={t("ფასი", "Price")} htmlFor="pkg-price" error={errors.price}>
                  <Input
                    id="pkg-price"
                    inputMode="decimal"
                    value={form.price}
                    onChange={(e) => set("price", e.target.value)}
                    placeholder="1800"
                    aria-invalid={Boolean(errors.price)}
                  />
                </FormField>
                <FormField label={t("ვალუტა", "Currency")} htmlFor="pkg-currency">
                  <Select value={form.currency} onValueChange={(v) => set("currency", v)}>
                    <SelectTrigger id="pkg-currency" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CURRENCIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField
                  label={t("წარწერა ფასთან", "Price label")}
                  htmlFor="pkg-label"
                  optional
                  className="col-span-2"
                  hint={t("ჩანს ფასის შემდეგ.", "Shown after the price.")}
                >
                  <Input
                    id="pkg-label"
                    value={form.priceLabel}
                    onChange={(e) => set("priceLabel", e.target.value)}
                    placeholder={t("ერთჯერადად, თვეში, დაწყებული…", "one-time, per month, starting from…")}
                    maxLength={60}
                  />
                </FormField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label={t("გვერდები", "Pages")} htmlFor="pkg-pages" optional>
                  <Input
                    id="pkg-pages"
                    value={form.pageCount}
                    onChange={(e) => set("pageCount", e.target.value)}
                    placeholder={t("მაგ. 10 გვერდამდე", "e.g. Up to 10 pages")}
                    maxLength={60}
                  />
                </FormField>
                <FormField label={t("ენები", "Languages")} htmlFor="pkg-languages" optional hint={t("გამოყავით მძიმით.", "Separate with commas.")}>
                  <Input
                    id="pkg-languages"
                    value={form.languages}
                    onChange={(e) => set("languages", e.target.value)}
                    placeholder={t("ქართული, ინგლისური", "Georgian, English")}
                  />
                </FormField>
              </div>
            </div>

            <Separator />

            <div className="grid gap-5">
              <FormField
                label={t("რა შედის პაკეტში", "What's included")}
                htmlFor="pkg-features"
                optional
                hint={t("თითო პუნქტი ცალკე ხაზზე.", "One item per line.")}
              >
                <Textarea
                  id="pkg-features"
                  value={form.features}
                  onChange={(e) => set("features", e.target.value)}
                  placeholder={t(
                    "ინდივიდუალური დიზაინი\nმობილურზე მორგებული განლაგება\nსაკონტაქტო ფორმა",
                    "Custom design\nMobile-friendly layout\nContact form"
                  )}
                  className="min-h-32"
                />
              </FormField>
              <FormField
                label={t("დამატებითი სერვისები", "Additional services")}
                htmlFor="pkg-services"
                optional
                hint={t("თითო სერვისი ცალკე ხაზზე.", "One service per line.")}
              >
                <Textarea
                  id="pkg-services"
                  value={form.additionalServices}
                  onChange={(e) => set("additionalServices", e.target.value)}
                  placeholder={t(
                    "დომენისა და ჰოსტინგის მოწყობა\nტექსტების მომზადება",
                    "Domain and hosting setup\nCopywriting"
                  )}
                  className="min-h-24"
                />
              </FormField>
            </div>

            <Separator />

            <div className="grid gap-5">
              <FormField
                label={t("გადახდის პირობები", "Payment terms")}
                htmlFor="pkg-payment"
                optional
                error={errors.paymentConditions}
              >
                <Textarea
                  id="pkg-payment"
                  value={form.paymentConditions}
                  onChange={(e) => set("paymentConditions", e.target.value)}
                  placeholder={t("მაგ. 50% წინასწარ, 50% გაშვებისას.", "e.g. 50% upfront, 50% at launch.")}
                  className="min-h-20"
                />
              </FormField>
              <FormField
                label={t("დამატებითი შენიშვნები", "Additional notes")}
                htmlFor="pkg-notes"
                optional
                error={errors.additionalNotes}
              >
                <Textarea
                  id="pkg-notes"
                  value={form.additionalNotes}
                  onChange={(e) => set("additionalNotes", e.target.value)}
                  placeholder={t(
                    "ყველაფერი, რაც თანამშრომელმა უნდა იცოდეს ან კლიენტს უთხრას.",
                    "Anything staff should know or tell the client."
                  )}
                  className="min-h-20"
                />
              </FormField>

            </div>

            <Separator />

            <EnglishFields>
              <FormField label={t("პაკეტის სახელი ინგლისურად", "Package name in English")} htmlFor="pkg-name-en" optional>
                <Input id="pkg-name-en" lang="en" value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} placeholder={t("ჩაწერეთ ინგლისურად…", "e.g. Business")} maxLength={120} />
              </FormField>
              <FormField
                label={t("მოკლე აღწერა ინგლისურად", "Short description in English")}
                htmlFor="pkg-description-en"
                optional
                error={errors.descriptionEn}
              >
                <Input id="pkg-description-en" lang="en" value={form.descriptionEn} onChange={(e) => set("descriptionEn", e.target.value)} maxLength={600} />
              </FormField>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label={t("წარწერა ფასთან ინგლისურად", "Price label in English")} htmlFor="pkg-label-en" optional>
                  <Input id="pkg-label-en" lang="en" value={form.priceLabelEn} onChange={(e) => set("priceLabelEn", e.target.value)} placeholder={t("ჩაწერეთ ინგლისურად…", "one-time, per month…")} maxLength={60} />
                </FormField>
                <FormField label={t("გვერდები ინგლისურად", "Pages in English")} htmlFor="pkg-pages-en" optional>
                  <Input id="pkg-pages-en" lang="en" value={form.pageCountEn} onChange={(e) => set("pageCountEn", e.target.value)} placeholder={t("ჩაწერეთ ინგლისურად…", "e.g. Up to 10 pages")} maxLength={60} />
                </FormField>
              </div>
              <FormField
                label={t("ენები ინგლისურად", "Languages in English")}
                htmlFor="pkg-languages-en"
                optional
                hint={t("გამოყავით მძიმით.", "Separate with commas.")}
              >
                <Input id="pkg-languages-en" lang="en" value={form.languagesEn} onChange={(e) => set("languagesEn", e.target.value)} placeholder={t("ჩაწერეთ ინგლისურად…", "Georgian, English")} />
              </FormField>
              <FormField
                label={t("რა შედის პაკეტში — ინგლისურად", "What's included — in English")}
                htmlFor="pkg-features-en"
                optional
                hint={t("თითო პუნქტი ცალკე ხაზზე.", "One item per line.")}
              >
                <Textarea id="pkg-features-en" lang="en" value={form.featuresEn} onChange={(e) => set("featuresEn", e.target.value)} placeholder={t("თითო პუნქტი ინგლისურად, ცალკე ხაზზე…", "Custom design\nMobile-friendly layout")} className="min-h-28" />
              </FormField>
              <FormField
                label={t("დამატებითი სერვისები ინგლისურად", "Additional services in English")}
                htmlFor="pkg-services-en"
                optional
                hint={t("თითო სერვისი ცალკე ხაზზე.", "One service per line.")}
              >
                <Textarea id="pkg-services-en" lang="en" value={form.additionalServicesEn} onChange={(e) => set("additionalServicesEn", e.target.value)} className="min-h-20" />
              </FormField>
              <FormField
                label={t("გადახდის პირობები ინგლისურად", "Payment terms in English")}
                htmlFor="pkg-payment-en"
                optional
                error={errors.paymentConditionsEn}
              >
                <Textarea id="pkg-payment-en" lang="en" value={form.paymentConditionsEn} onChange={(e) => set("paymentConditionsEn", e.target.value)} placeholder={t("ჩაწერეთ ინგლისურად…", "e.g. 50% upfront, 50% at launch.")} className="min-h-16" />
              </FormField>
              <FormField
                label={t("დამატებითი შენიშვნები ინგლისურად", "Additional notes in English")}
                htmlFor="pkg-notes-en"
                optional
                error={errors.additionalNotesEn}
              >
                <Textarea id="pkg-notes-en" lang="en" value={form.additionalNotesEn} onChange={(e) => set("additionalNotesEn", e.target.value)} className="min-h-16" />
              </FormField>
            </EnglishFields>

            <Separator />

            <div className="grid gap-5">
              <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
                <div>
                  <Label htmlFor="pkg-featured" className="font-semibold">
                    {t("„ყველაზე პოპულარულად“ მონიშვნა", 'Mark as "Most popular"')}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {t("ამ პაკეტზე ყურადღებას ამახვილებს.", "Draws attention to this package.")}
                  </p>
                </div>
                <Switch
                  id="pkg-featured"
                  checked={form.isFeatured}
                  onCheckedChange={(v) => set("isFeatured", v)}
                />
              </div>

              <FormField
                label={t("რიგითობა", "Order")}
                htmlFor="pkg-order"
                hint={t("უფრო მცირე ნომრის მქონე ჩანაწერი პირველი ჩანს.", "Entries with a lower number appear first.")}
              >
                <Input
                  id="pkg-order"
                  type="number"
                  inputMode="numeric"
                  value={form.sortOrder}
                  onChange={(e) => set("sortOrder", e.target.value)}
                  className="w-28"
                />
              </FormField>
            </div>
          </div>

          <SheetFooter className="flex-row justify-end border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              {t("გაუქმება", "Cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? t("ცვლილებების შენახვა", "Save changes") : t("პაკეტის შექმნა", "Create package")}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

// -----------------------------------------------------------------------------
// Payment option editor
// -----------------------------------------------------------------------------

function PaymentOptionDialog({
  state,
  onClose,
  nextSortOrder,
}: {
  state: EditorState<PaymentOption>
  onClose: () => void
  nextSortOrder: number
}) {
  const save = useSaveRow("payment_options")
  const t = useT()
  const item = state.open ? state.item : null
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [titleEn, setTitleEn] = useState("")
  const [descriptionEn, setDescriptionEn] = useState("")
  const [sortOrder, setSortOrder] = useState("0")
  const [error, setError] = useState<string>()

  // Reset the form each time the dialog opens (not on background refreshes).
  const [wasOpen, setWasOpen] = useState(false)
  if (state.open !== wasOpen) {
    setWasOpen(state.open)
    if (state.open) {
      setTitle(item?.title ?? "")
      setDescription(item?.description ?? "")
      setTitleEn(item?.title_en ?? "")
      setDescriptionEn(item?.description_en ?? "")
      setSortOrder(String(item?.sort_order ?? nextSortOrder))
      setError(undefined)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return setError(t("დაამატეთ სათაური.", "Add a title."))
    if (description.length > 2000)
      return setError(t("აღწერა არ უნდა აღემატებოდეს 2 000 სიმბოლოს.", "The description can't be longer than 2,000 characters."))
    if (descriptionEn.length > 2000)
      return setError(t("ინგლისური აღწერა არ უნდა აღემატებოდეს 2 000 სიმბოლოს.", "The English description can't be longer than 2,000 characters."))
    try {
      await save.mutateAsync({
        id: item?.id,
        values: {
          title: title.trim(),
          description: description.trim(),
          title_en: titleEn.trim(),
          description_en: descriptionEn.trim(),
          sort_order: Number.parseInt(sortOrder, 10) || 0,
        },
      })
      toast.success(item ? t("გადახდის ვარიანტი განახლდა", "Payment option updated") : t("გადახდის ვარიანტი დაემატა", "Payment option added"))
      onClose()
    } catch (err) {
      toast.error(t("გადახდის ვარიანტის შენახვა ვერ მოხერხდა", "Couldn't save payment option"), { description: errorMessage(err) })
    }
  }

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>
              {item ? t("გადახდის ვარიანტის რედაქტირება", "Edit payment option") : t("გადახდის ახალი ვარიანტი", "New payment option")}
            </DialogTitle>
            <DialogDescription>
              {t(
                "გადახდის მეთოდები და პრინციპები, რომლებიც პაკეტების ქვემოთ ჩანს.",
                "Payment methods and principles shown below the packages."
              )}
            </DialogDescription>
          </DialogHeader>
          <FormField label={t("სათაური", "Title")} htmlFor="po-title" error={error}>
            <Input
              id="po-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("მაგ. ეტაპობრივი გადახდა", "e.g. Payment in stages")}
              maxLength={120}
              autoFocus
              aria-invalid={Boolean(error)}
            />
          </FormField>
          <FormField
            label={t("აღწერა", "Description")}
            htmlFor="po-description"
            optional
            hint={t("სიისთვის ხაზი დაიწყეთ „- “ სიმბოლოთი.", 'For a list, start each line with "- ".')}
          >
            <Textarea
              id="po-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("აუხსენით, როგორ მუშაობს ეს კლიენტისთვის.", "Explain how this works for the client.")}
              className="min-h-28"
            />
          </FormField>
          <EnglishFields>
            <FormField label={t("სათაური ინგლისურად", "Title in English")} htmlFor="po-title-en" optional>
              <Input id="po-title-en" lang="en" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder={t("ჩაწერეთ ინგლისურად…", "e.g. Payment in stages")} maxLength={120} />
            </FormField>
            <FormField label={t("აღწერა ინგლისურად", "Description in English")} htmlFor="po-description-en" optional>
              <Textarea id="po-description-en" lang="en" value={descriptionEn} onChange={(e) => setDescriptionEn(e.target.value)} className="min-h-24" />
            </FormField>
          </EnglishFields>
          <FormField
                label={t("რიგითობა", "Order")}
                htmlFor="po-order"
                hint={t("უფრო მცირე ნომრის მქონე ჩანაწერი პირველი ჩანს.", "Entries with a lower number appear first.")}
              >
            <Input
              id="po-order"
              type="number"
              inputMode="numeric"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="w-28"
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              {t("გაუქმება", "Cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? t("ცვლილებების შენახვა", "Save changes") : t("ვარიანტის დამატება", "Add option")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

function nextOrder(items: { sort_order: number }[] | undefined) {
  return items?.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 0
}

export function AdminPricingPage() {
  const packages = usePackages()
  const paymentOptions = usePaymentOptions()
  const deletePackage = useDeleteRow("pricing_packages")
  const deleteOption = useDeleteRow("payment_options")

  const [packageEditor, setPackageEditor] = useState<EditorState<PricingPackage>>({ open: false })
  const [optionEditor, setOptionEditor] = useState<EditorState<PaymentOption>>({ open: false })
  const [packageToDelete, setPackageToDelete] = useState<PricingPackage | null>(null)
  const [optionToDelete, setOptionToDelete] = useState<PaymentOption | null>(null)
  const t = useT()
  const lang = useLang()

  const confirmDeletePackage = async () => {
    if (!packageToDelete) return
    try {
      await deletePackage.mutateAsync(packageToDelete.id)
      toast.success(t(`„${packageToDelete.name}“ წაიშალა`, `"${packageToDelete.name}" deleted`))
    } catch (err) {
      toast.error(t("პაკეტის წაშლა ვერ მოხერხდა", "Couldn't delete package"), { description: errorMessage(err) })
      throw err
    }
  }

  const confirmDeleteOption = async () => {
    if (!optionToDelete) return
    try {
      await deleteOption.mutateAsync(optionToDelete.id)
      toast.success(t(`„${optionToDelete.title}“ წაიშალა`, `"${optionToDelete.title}" deleted`))
    } catch (err) {
      toast.error(t("გადახდის ვარიანტის წაშლა ვერ მოხერხდა", "Couldn't delete payment option"), { description: errorMessage(err) })
      throw err
    }
  }

  return (
    <div className="space-y-6">
      <AdminCard
        title={t("ფასების პაკეტები", "Pricing packages")}
        description={t(
          "ფასები, შემადგენლობა და პირობები, რომლებსაც თანამშრომლები კლიენტებს სთავაზობენ.",
          "The prices, contents and terms staff offer to clients."
        )}
        actions={
          <Button onClick={() => setPackageEditor({ open: true, item: null })}>
            <PackagePlus data-icon="inline-start" />
            {t("ახალი პაკეტი", "New package")}
          </Button>
        }
      >
        {packages.isPending ? (
          <ListSkeletonRows rows={3} />
        ) : packages.error ? (
          <ErrorState className="m-5 border-0" error={packages.error} onRetry={() => void packages.refetch()} />
        ) : !packages.data.length ? (
          <EmptyState
            className="m-5"
            icon={Package}
            title={t("პაკეტები ჯერ არ არის", "No packages yet")}
            description={t("დაამატეთ პირველი ვებსაიტის ან QR მენიუს პაკეტი.", "Add the first website or QR menu package.")}
          />
        ) : (
          <ul className="divide-y">
            {packages.data.map((raw) => ({ raw, pkg: localizePackage(raw, lang) })).map(({ raw, pkg }) => (
              <li key={pkg.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{pkg.name}</p>
                    {pkg.is_featured ? (
                      <Badge variant="outline" className="border-lumen/50 bg-lumen-soft text-lumen-strong">
                        <Star />
                        {t("ყველაზე პოპულარული", "Most popular")}
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {[
                      pkg.page_count,
                      pkg.languages.length
                        ? t(
                            `${pkg.languages.length} ენა`,
                            `${pkg.languages.length} ${pkg.languages.length === 1 ? "language" : "languages"}`
                          )
                        : "",
                      t(`${pkg.features.length} პუნქტი`, `${pkg.features.length} ${pkg.features.length === 1 ? "item" : "items"}`),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <p className="font-display text-2xl tabular-nums">
                    {formatPrice(pkg.price, pkg.currency)}
                    {pkg.price_label ? (
                      <span className="ml-1.5 font-sans text-xs text-muted-foreground">{pkg.price_label}</span>
                    ) : null}
                  </p>
                  <RowActions
                    label={pkg.name}
                    onEdit={() => setPackageEditor({ open: true, item: raw })}
                    onDelete={() => setPackageToDelete(pkg)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      <AdminCard
        title={t("გადახდის ვარიანტები და პრინციპები", "Payment options & principles")}
        description={t("როგორ იხდიან კლიენტები; ჩანს პაკეტების ქვემოთ.", "How clients pay; shown below the packages.")}
        actions={
          <Button variant="outline" onClick={() => setOptionEditor({ open: true, item: null })}>
            <Plus data-icon="inline-start" />
            {t("ვარიანტის დამატება", "Add option")}
          </Button>
        }
      >
        {paymentOptions.isPending ? (
          <ListSkeletonRows rows={3} />
        ) : paymentOptions.error ? (
          <ErrorState
            className="m-5 border-0"
            error={paymentOptions.error}
            onRetry={() => void paymentOptions.refetch()}
          />
        ) : !paymentOptions.data.length ? (
          <EmptyState
            className="m-5"
            icon={CreditCard}
            title={t("გადახდის ვარიანტები ჯერ არ არის", "No payment options yet")}
            description={t(
              "აღწერეთ გადახდის მეთოდები და პრინციპები, მაგალითად ეტაპობრივი გადახდა ან ინვოისით გადახდა.",
              "Describe payment methods and principles, for example paying in stages or by invoice."
            )}
          />
        ) : (
          <ul className="divide-y">
            {paymentOptions.data.map((raw, index) => ({ raw, option: localizePaymentOption(raw, lang), index })).map(({ raw, option, index }) => (
              <li key={option.id} className="flex items-start gap-4 px-5 py-4 sm:px-6">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{option.title}</p>
                  {option.description ? (
                    <p className="line-clamp-2 text-sm text-muted-foreground">{option.description}</p>
                  ) : null}
                </div>
                <RowActions
                  label={option.title}
                  onEdit={() => setOptionEditor({ open: true, item: raw })}
                  onDelete={() => setOptionToDelete(option)}
                />
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      <PackageSheet
        state={packageEditor}
        onClose={() => setPackageEditor({ open: false })}
        nextSortOrder={nextOrder(packages.data)}
      />
      <PaymentOptionDialog
        state={optionEditor}
        onClose={() => setOptionEditor({ open: false })}
        nextSortOrder={nextOrder(paymentOptions.data)}
      />

      <ConfirmDialog
        open={Boolean(packageToDelete)}
        onOpenChange={(open) => !open && setPackageToDelete(null)}
        title={t(`წავშალოთ „${packageToDelete?.name ?? ""}“?`, `Delete "${packageToDelete?.name ?? ""}"?`)}
        description={t(
          "თანამშრომლები ამ პაკეტს და მის ფასს აღარ დაინახავენ. ამ მოქმედების გაუქმება შეუძლებელია.",
          "Staff will no longer see this package or its price. This can't be undone."
        )}
        confirmLabel={t("პაკეტის წაშლა", "Delete package")}
        onConfirm={confirmDeletePackage}
      />
      <ConfirmDialog
        open={Boolean(optionToDelete)}
        onOpenChange={(open) => !open && setOptionToDelete(null)}
        title={t(`წავშალოთ „${optionToDelete?.title ?? ""}“?`, `Delete "${optionToDelete?.title ?? ""}"?`)}
        description={t(
          "გადახდის ეს ვარიანტი ფასების გვერდიდან წაიშლება. ამ მოქმედების გაუქმება შეუძლებელია.",
          "This payment option will be removed from the pricing page. This can't be undone."
        )}
        confirmLabel={t("ვარიანტის წაშლა", "Delete option")}
        onConfirm={confirmDeleteOption}
      />
    </div>
  )
}
