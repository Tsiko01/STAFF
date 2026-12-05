import { useState } from "react"
import { Clock3, Loader2, Send, UserPlus } from "lucide-react"
import { toast } from "sonner"

import { FormField } from "@/components/common/form-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { usePackages, useSubmitClient } from "@/lib/data"
import { errorMessage, shiftDay, tbilisiToday } from "@/lib/format"
import { useLang, useT } from "@/lib/i18n"
import { localizePackage } from "@/lib/localize"
import { cn } from "@/lib/utils"
import type { ClientSubmission } from "@/types/database"

type Errors = Partial<Record<"name" | "phone" | "date", string>>

/**
 * "Register a new client". The database stores every submission as pending;
 * it only counts toward the submitter's results once an administrator approves it.
 */
export function SubmitClientForm({ className }: { className?: string }) {
  const submit = useSubmitClient()
  const packages = usePackages()
  const t = useT()
  const lang = useLang()
  const today = tbilisiToday()

  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [service, setService] = useState("")
  const [date, setDate] = useState(today)
  const [notes, setNotes] = useState("")
  const [errors, setErrors] = useState<Errors>({})
  const [sent, setSent] = useState<ClientSubmission | null>(null)

  const validate = (): Errors => {
    const next: Errors = {}
    const trimmed = name.trim()
    if (!trimmed) next.name = t("მიუთითეთ კლიენტის სრული სახელი.", "Enter the client's full name.")
    else if (trimmed.length > 160) next.name = t("გამოიყენეთ მაქსიმუმ 160 სიმბოლო.", "Use at most 160 characters.")
    const digits = phone.replace(/\D/g, "")
    if (!phone.trim()) next.phone = t("მიუთითეთ კლიენტის ტელეფონის ნომერი.", "Enter the client's phone number.")
    else if (digits.length < 6 || digits.length > 20)
      next.phone = t("შეიყვანეთ სწორი ტელეფონის ნომერი (6–20 ციფრი).", "Enter a valid phone number (6–20 digits).")
    if (!date) next.date = t("აირჩიეთ თარიღი.", "Choose a date.")
    else if (date > today) next.date = t("თარიღი მომავალში ვერ იქნება.", "The date can't be in the future.")
    else if (date < shiftDay(today, -365)) next.date = t("თარიღი ერთ წელზე ძველი ვერ იქნება.", "The date can't be more than a year ago.")
    return next
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      const row = await submit.mutateAsync({
        client_name: name.trim(),
        client_phone: phone.trim(),
        service: service.trim(),
        referral_date: date,
        notes: notes.trim(),
      })
      setSent(row)
      toast.success(t("განაცხადი გაიგზავნა შესამოწმებლად", "Submission sent for review"), {
        description: t(
          "ადმინისტრატორი შეამოწმებს და დადასტურების შემდეგ კლიენტი ჩაითვლება თქვენს სტატისტიკაში.",
          "An administrator will verify it. Once approved, the client counts toward your statistics."
        ),
      })
      setName("")
      setPhone("")
      setService("")
      setDate(tbilisiToday())
      setNotes("")
    } catch (err) {
      toast.error(t("განაცხადის გაგზავნა ვერ მოხერხდა", "Couldn't send the submission"), { description: errorMessage(err) })
    }
  }

  const serviceOptions = [...new Set((packages.data ?? []).map((p) => localizePackage(p, lang).name))]

  return (
    <form onSubmit={handleSubmit} className={cn("grid gap-4 rounded-2xl border bg-card p-5 sm:p-6", className)} noValidate>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-lumen-soft text-lumen-strong ring-1 ring-lumen/30">
          <UserPlus className="size-5" />
        </span>
        <div>
          <h2 className="font-semibold">{t("ახალი კლიენტის რეგისტრაცია", "Register a new client")}</h2>
          <p className="text-sm text-muted-foreground">
            {t(
              "კლიენტი თქვენს შედეგებში ჩაითვლება მხოლოდ ადმინისტრატორის დადასტურების შემდეგ.",
              "The client counts toward your results only after an administrator approves it."
            )}
          </p>
        </div>
      </div>

      {sent ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <Clock3 className="mt-0.5 size-4 shrink-0" />
          <p className="flex-1">
            {t(
              `„${sent.client_name}“ გაიგზავნა შესამოწმებლად. სტატუსი: ელოდება შემოწმებას.`,
              `"${sent.client_name}" was sent for review. Status: pending.`
            )}
          </p>
          <button
            type="button"
            className="text-xs font-medium underline-offset-2 hover:underline"
            onClick={() => setSent(null)}
          >
            {t("დახურვა", "Dismiss")}
          </button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t("კლიენტის სრული სახელი", "Client full name")} htmlFor="sub-name" error={errors.name}>
          <Input
            id="sub-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("მაგ. ნინო ბერიძე", "e.g. Nino Beridze")}
            maxLength={160}
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
          />
        </FormField>
        <FormField label={t("ტელეფონის ნომერი", "Phone number")} htmlFor="sub-phone" error={errors.phone}>
          <Input
            id="sub-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+995 5XX XX XX XX"
            maxLength={40}
            autoComplete="off"
            aria-invalid={Boolean(errors.phone)}
          />
        </FormField>
        <FormField
          label={t("სერვისი ან პროდუქტი", "Service or product")}
          htmlFor="sub-service"
          optional
          hint={serviceOptions.length ? t("აირჩიეთ პაკეტი ან ჩაწერეთ თავად.", "Pick a package or type your own.") : undefined}
        >
          <Input
            id="sub-service"
            value={service}
            onChange={(e) => setService(e.target.value)}
            list="sub-service-options"
            placeholder={t("მაგ. ვებსაიტი", "e.g. Website")}
            maxLength={160}
            autoComplete="off"
          />
          <datalist id="sub-service-options">
            {serviceOptions.map((option) => (
              <option key={option} value={option} />
            ))}
          </datalist>
        </FormField>
        <FormField label={t("მოყვანის თარიღი", "Referral date")} htmlFor="sub-date" error={errors.date}>
          <Input
            id="sub-date"
            type="date"
            value={date}
            max={today}
            min={shiftDay(today, -365)}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={Boolean(errors.date)}
          />
        </FormField>
      </div>
      <FormField label={t("დამატებითი შენიშვნა", "Additional notes")} htmlFor="sub-notes" optional>
        <Textarea
          id="sub-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t("მაგ. როგორ გაიგო ჩვენ შესახებ, რა აინტერესებს", "e.g. How they heard about us, what they're interested in")}
          maxLength={1000}
          className="min-h-20"
        />
      </FormField>
      <div>
        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <Send data-icon="inline-start" />}
          {t("შესამოწმებლად გაგზავნა", "Send for review")}
        </Button>
      </div>
    </form>
  )
}
