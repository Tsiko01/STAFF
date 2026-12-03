import { useState } from "react"
import { CreditCard, Loader2, Package, PackagePlus, Plus, Star } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows, RowActions, type EditorState } from "@/components/admin/admin-ui"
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
  isFeatured: boolean
  sortOrder: string
}

const emptyPackage: PackageForm = {
  name: "",
  description: "",
  price: "",
  currency: "GEL",
  priceLabel: "ერთჯერადად",
  pageCount: "",
  languages: "",
  features: "",
  additionalServices: "",
  paymentConditions: "",
  additionalNotes: "",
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
              isFeatured: item.is_featured,
              sortOrder: String(item.sort_order),
            }
          : { ...emptyPackage, sortOrder: String(nextSortOrder) }
      )
    }
  }

  const set = <K extends keyof PackageForm>(key: K, value: PackageForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const price = Number(form.price.replace(",", "."))
    const next: typeof errors = {}
    if (!form.name.trim()) next.name = "მიუთითეთ პაკეტის სახელი."
    if (form.price.trim() === "" || !Number.isFinite(price) || price < 0)
      next.price = "შეიყვანეთ ფასი (0 ან მეტი)."
    if (form.description.length > 600) next.description = "გამოიყენეთ მაქსიმუმ 600 სიმბოლო."
    if (form.paymentConditions.length > 2000) next.paymentConditions = "გამოიყენეთ მაქსიმუმ 2 000 სიმბოლო."
    if (form.additionalNotes.length > 2000) next.additionalNotes = "გამოიყენეთ მაქსიმუმ 2 000 სიმბოლო."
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
          is_featured: form.isFeatured,
          sort_order: Number.parseInt(form.sortOrder, 10) || 0,
        },
      })
      toast.success(item ? "პაკეტი განახლდა" : "პაკეტი შეიქმნა", {
        description: "თანამშრომლები უკვე ხედავენ განახლებულ ფასებს.",
      })
      onClose()
    } catch (err) {
      toast.error("პაკეტის შენახვა ვერ მოხერხდა", { description: errorMessage(err) })
    }
  }

  return (
    <Sheet open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">
        <form onSubmit={handleSubmit} className="flex h-full flex-col">
          <SheetHeader className="border-b">
            <SheetTitle>{item ? `რედაქტირება: ${item.name}` : "ფასის ახალი პაკეტი"}</SheetTitle>
            <SheetDescription>ჩანს ყველა თანამშრომლისთვის გვერდზე „ფასები და გადახდები“.</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
            <div className="grid gap-5">
              <FormField label="პაკეტის სახელი" htmlFor="pkg-name" error={errors.name}>
                <Input
                  id="pkg-name"
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="მაგ. ბიზნესი"
                  maxLength={120}
                  aria-invalid={Boolean(errors.name)}
                />
              </FormField>
              <FormField label="მოკლე აღწერა" htmlFor="pkg-description" optional error={errors.description}>
                <Input
                  id="pkg-description"
                  value={form.description}
                  onChange={(e) => set("description", e.target.value)}
                  placeholder="ვისთვისაა ეს პაკეტი?"
                  maxLength={600}
                />
              </FormField>

              <div className="grid grid-cols-[1fr_7rem] gap-3">
                <FormField label="ფასი" htmlFor="pkg-price" error={errors.price}>
                  <Input
                    id="pkg-price"
                    inputMode="decimal"
                    value={form.price}
                    onChange={(e) => set("price", e.target.value)}
                    placeholder="1800"
                    aria-invalid={Boolean(errors.price)}
                  />
                </FormField>
                <FormField label="ვალუტა" htmlFor="pkg-currency">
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
                <FormField label="წარწერა ფასთან" htmlFor="pkg-label" optional className="col-span-2" hint="ჩანს ფასის შემდეგ.">
                  <Input
                    id="pkg-label"
                    value={form.priceLabel}
                    onChange={(e) => set("priceLabel", e.target.value)}
                    placeholder="ერთჯერადად, თვეში, დაწყებული…"
                    maxLength={60}
                  />
                </FormField>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="გვერდები" htmlFor="pkg-pages" optional>
                  <Input
                    id="pkg-pages"
                    value={form.pageCount}
                    onChange={(e) => set("pageCount", e.target.value)}
                    placeholder="მაგ. 10 გვერდამდე"
                    maxLength={60}
                  />
                </FormField>
                <FormField label="ენები" htmlFor="pkg-languages" optional hint="გამოყავით მძიმით.">
                  <Input
                    id="pkg-languages"
                    value={form.languages}
                    onChange={(e) => set("languages", e.target.value)}
                    placeholder="ქართული, ინგლისური"
                  />
                </FormField>
              </div>
            </div>

            <Separator />

            <div className="grid gap-5">
              <FormField label="რა შედის პაკეტში" htmlFor="pkg-features" optional hint="თითო პუნქტი ცალკე ხაზზე.">
                <Textarea
                  id="pkg-features"
                  value={form.features}
                  onChange={(e) => set("features", e.target.value)}
                  placeholder={"ინდივიდუალური დიზაინი\nმობილურზე მორგებული განლაგება\nსაკონტაქტო ფორმა"}
                  className="min-h-32"
                />
              </FormField>
              <FormField
                label="დამატებითი სერვისები"
                htmlFor="pkg-services"
                optional
                hint="თითო სერვისი ცალკე ხაზზე."
              >
                <Textarea
                  id="pkg-services"
                  value={form.additionalServices}
                  onChange={(e) => set("additionalServices", e.target.value)}
                  placeholder={"დომენისა და ჰოსტინგის მოწყობა\nტექსტების მომზადება"}
                  className="min-h-24"
                />
              </FormField>
            </div>

            <Separator />

            <div className="grid gap-5">
              <FormField
                label="გადახდის პირობები"
                htmlFor="pkg-payment"
                optional
                error={errors.paymentConditions}
              >
                <Textarea
                  id="pkg-payment"
                  value={form.paymentConditions}
                  onChange={(e) => set("paymentConditions", e.target.value)}
                  placeholder="მაგ. 50% წინასწარ, 50% გაშვებისას."
                  className="min-h-20"
                />
              </FormField>
              <FormField label="დამატებითი შენიშვნები" htmlFor="pkg-notes" optional error={errors.additionalNotes}>
                <Textarea
                  id="pkg-notes"
                  value={form.additionalNotes}
                  onChange={(e) => set("additionalNotes", e.target.value)}
                  placeholder="ყველაფერი, რაც თანამშრომელმა უნდა იცოდეს ან კლიენტს უთხრას."
                  className="min-h-20"
                />
              </FormField>

              <div className="flex items-center justify-between gap-4 rounded-xl border p-4">
                <div>
                  <Label htmlFor="pkg-featured" className="font-semibold">
                    „ყველაზე პოპულარულად“ მონიშვნა
                  </Label>
                  <p className="text-xs text-muted-foreground">ამ პაკეტზე ყურადღებას ამახვილებს.</p>
                </div>
                <Switch
                  id="pkg-featured"
                  checked={form.isFeatured}
                  onCheckedChange={(v) => set("isFeatured", v)}
                />
              </div>

              <FormField label="რიგითობა" htmlFor="pkg-order" hint="უფრო მცირე ნომრის მქონე ჩანაწერი პირველი ჩანს.">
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
              გაუქმება
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? "ცვლილებების შენახვა" : "პაკეტის შექმნა"}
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
  const item = state.open ? state.item : null
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [sortOrder, setSortOrder] = useState("0")
  const [error, setError] = useState<string>()

  // Reset the form each time the dialog opens (not on background refreshes).
  const [wasOpen, setWasOpen] = useState(false)
  if (state.open !== wasOpen) {
    setWasOpen(state.open)
    if (state.open) {
      setTitle(item?.title ?? "")
      setDescription(item?.description ?? "")
      setSortOrder(String(item?.sort_order ?? nextSortOrder))
      setError(undefined)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return setError("დაამატეთ სათაური.")
    if (description.length > 2000) return setError("აღწერა არ უნდა აღემატებოდეს 2 000 სიმბოლოს.")
    try {
      await save.mutateAsync({
        id: item?.id,
        values: {
          title: title.trim(),
          description: description.trim(),
          sort_order: Number.parseInt(sortOrder, 10) || 0,
        },
      })
      toast.success(item ? "გადახდის ვარიანტი განახლდა" : "გადახდის ვარიანტი დაემატა")
      onClose()
    } catch (err) {
      toast.error("გადახდის ვარიანტის შენახვა ვერ მოხერხდა", { description: errorMessage(err) })
    }
  }

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{item ? "გადახდის ვარიანტის რედაქტირება" : "გადახდის ახალი ვარიანტი"}</DialogTitle>
            <DialogDescription>
              გადახდის მეთოდები და პრინციპები, რომლებიც პაკეტების ქვემოთ ჩანს.
            </DialogDescription>
          </DialogHeader>
          <FormField label="სათაური" htmlFor="po-title" error={error}>
            <Input
              id="po-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="მაგ. ეტაპობრივი გადახდა"
              maxLength={120}
              autoFocus
              aria-invalid={Boolean(error)}
            />
          </FormField>
          <FormField label="აღწერა" htmlFor="po-description" optional hint='სიისთვის ხაზი დაიწყეთ „- “ სიმბოლოთი.'>
            <Textarea
              id="po-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="აუხსენით, როგორ მუშაობს ეს კლიენტისთვის."
              className="min-h-28"
            />
          </FormField>
          <FormField label="რიგითობა" htmlFor="po-order" hint="უფრო მცირე ნომრის მქონე ჩანაწერი პირველი ჩანს.">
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
              გაუქმება
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? "ცვლილებების შენახვა" : "ვარიანტის დამატება"}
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

  const confirmDeletePackage = async () => {
    if (!packageToDelete) return
    try {
      await deletePackage.mutateAsync(packageToDelete.id)
      toast.success(`„${packageToDelete.name}“ წაიშალა`)
    } catch (err) {
      toast.error("პაკეტის წაშლა ვერ მოხერხდა", { description: errorMessage(err) })
      throw err
    }
  }

  const confirmDeleteOption = async () => {
    if (!optionToDelete) return
    try {
      await deleteOption.mutateAsync(optionToDelete.id)
      toast.success(`„${optionToDelete.title}“ წაიშალა`)
    } catch (err) {
      toast.error("გადახდის ვარიანტის წაშლა ვერ მოხერხდა", { description: errorMessage(err) })
      throw err
    }
  }

  return (
    <div className="space-y-6">
      <AdminCard
        title="ფასების პაკეტები"
        description="ფასები, შემადგენლობა და პირობები, რომლებსაც თანამშრომლები კლიენტებს სთავაზობენ."
        actions={
          <Button onClick={() => setPackageEditor({ open: true, item: null })}>
            <PackagePlus data-icon="inline-start" />
            ახალი პაკეტი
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
            title="პაკეტები ჯერ არ არის"
            description="დაამატეთ პირველი ვებსაიტის ან QR მენიუს პაკეტი."
          />
        ) : (
          <ul className="divide-y">
            {packages.data.map((pkg) => (
              <li key={pkg.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{pkg.name}</p>
                    {pkg.is_featured ? (
                      <Badge variant="outline" className="border-lumen/50 bg-lumen-soft text-lumen-strong">
                        <Star />
                        ყველაზე პოპულარული
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {[
                      pkg.page_count,
                      pkg.languages.length ? `${pkg.languages.length} ენა` : "",
                      `${pkg.features.length} პუნქტი`,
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
                    onEdit={() => setPackageEditor({ open: true, item: pkg })}
                    onDelete={() => setPackageToDelete(pkg)}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      <AdminCard
        title="გადახდის ვარიანტები და პრინციპები"
        description="როგორ იხდიან კლიენტები; ჩანს პაკეტების ქვემოთ."
        actions={
          <Button variant="outline" onClick={() => setOptionEditor({ open: true, item: null })}>
            <Plus data-icon="inline-start" />
            ვარიანტის დამატება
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
            title="გადახდის ვარიანტები ჯერ არ არის"
            description="აღწერეთ გადახდის მეთოდები და პრინციპები, მაგალითად ეტაპობრივი გადახდა ან ინვოისით გადახდა."
          />
        ) : (
          <ul className="divide-y">
            {paymentOptions.data.map((option, index) => (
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
                  onEdit={() => setOptionEditor({ open: true, item: option })}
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
        title={`წავშალოთ „${packageToDelete?.name ?? ""}“?`}
        description="თანამშრომლები ამ პაკეტს და მის ფასს აღარ დაინახავენ. ამ მოქმედების გაუქმება შეუძლებელია."
        confirmLabel="პაკეტის წაშლა"
        onConfirm={confirmDeletePackage}
      />
      <ConfirmDialog
        open={Boolean(optionToDelete)}
        onOpenChange={(open) => !open && setOptionToDelete(null)}
        title={`წავშალოთ „${optionToDelete?.title ?? ""}“?`}
        description="გადახდის ეს ვარიანტი ფასების გვერდიდან წაიშლება. ამ მოქმედების გაუქმება შეუძლებელია."
        confirmLabel="ვარიანტის წაშლა"
        onConfirm={confirmDeleteOption}
      />
    </div>
  )
}
