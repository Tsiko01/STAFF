import { useState } from "react"
import { CheckCircle2, Loader2, TimerOff, UserPlus, Users } from "lucide-react"
import { Navigate } from "react-router"
import { toast } from "sonner"

import { FormField } from "@/components/common/form-field"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useAddInternClient, useInternClients } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { useT } from "@/lib/i18n"
import { CLIENTS_REQUIRED, INTERN_DAYS, internshipStatus, splitDuration, useNow } from "@/lib/internship"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"

function CountdownBlock({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center rounded-2xl border bg-card px-2 py-4 sm:py-5">
      <span className="font-display text-4xl leading-none tabular-nums sm:text-5xl">
        {String(value).padStart(2, "0")}
      </span>
      <span className="mt-2 text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

function AddClientForm() {
  const add = useAddInternClient()
  const t = useT()
  const [name, setName] = useState("")
  const [contact, setContact] = useState("")
  const [note, setNote] = useState("")
  const [error, setError] = useState<string>()

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError(t("მიუთითეთ კლიენტის ან ბიზნესის სახელი.", "Enter the client's or business's name."))
    if (trimmed.length > 160) return setError(t("გამოიყენეთ მაქსიმუმ 160 სიმბოლო.", "Use at most 160 characters."))
    setError(undefined)
    try {
      await add.mutateAsync({ client_name: trimmed, contact: contact.trim(), note: note.trim() })
      toast.success(t("კლიენტი დაემატა", "Client added"), {
        description: t("ადმინისტრატორი ამას თავის პანელში დაინახავს.", "An administrator will see this in their panel."),
      })
      setName("")
      setContact("")
      setNote("")
    } catch (err) {
      toast.error(t("კლიენტის დამატება ვერ მოხერხდა", "Couldn't add client"), { description: errorMessage(err) })
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div>
        <h2 className="font-semibold">{t("მოყვანილი კლიენტის დამატება", "Add a client you brought in")}</h2>
        <p className="text-sm text-muted-foreground">
          {t(
            "დაამატეთ კლიენტი, რომელიც LUMEN-ს თქვენი მეშვეობით დაუკავშირდა.",
            "Add a client who contacted LUMEN through you."
          )}
        </p>
      </div>
      <FormField label={t("კლიენტი / ბიზნესი", "Client / business")} htmlFor="client-name" error={error}>
        <Input
          id="client-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("მაგ. კაფე „ლაზური“", "e.g. Café Lazuri")}
          maxLength={160}
          aria-invalid={Boolean(error)}
        />
      </FormField>
      <FormField label={t("კონტაქტი", "Contact")} htmlFor="client-contact" optional>
        <Input
          id="client-contact"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder={t("ტელეფონი ან ელფოსტა", "Phone or email")}
          maxLength={160}
        />
      </FormField>
      <FormField label={t("შენიშვნა", "Note")} htmlFor="client-note" optional>
        <Textarea
          id="client-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t("მაგ. დაინტერესებულია QR მენიუთი", "e.g. Interested in a QR menu")}
          maxLength={1000}
          className="min-h-20"
        />
      </FormField>
      <div>
        <Button type="submit" disabled={add.isPending}>
          {add.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <UserPlus data-icon="inline-start" />}
          {t("კლიენტის დამატება", "Add client")}
        </Button>
      </div>
    </form>
  )
}

export function InternshipPage() {
  const { profile, isIntern } = useAuth()
  const clients = useInternClients(isIntern)
  const now = useNow()
  const t = useT()

  if (!isIntern || !profile) return <Navigate to="/" replace />

  const status = internshipStatus(profile, clients.data ?? [], now)
  const { days, hours, minutes, seconds } = splitDuration(status?.remainingMs ?? 0)
  const myClients = (clients.data ?? []).filter((c) => c.intern_id === profile.id)

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("სტაჟირება", "Internship")}
        title={t("ჩემი სტაჟირება", "My internship")}
        description={t(
          `გუნდში დასარჩენად ${INTERN_DAYS} დღეში სულ მცირე ${CLIENTS_REQUIRED} კლიენტი უნდა მოიყვანოთ.`,
          `To stay on the team, bring in at least ${CLIENTS_REQUIRED} client within ${INTERN_DAYS} days.`
        )}
      />

      {status ? (
        <section
          className={cn(
            "rounded-3xl border p-5 sm:p-8",
            status.expired ? "bg-secondary/60" : status.qualified ? "bg-emerald-50" : "bg-lumen-soft/70"
          )}
        >
          {status.expired ? (
            <div className="flex items-start gap-3">
              <TimerOff className="mt-1 size-5 shrink-0 text-muted-foreground" />
              <div>
                <h2 className="font-display text-3xl tracking-tight">{t("სტაჟირების ვადა დასრულდა", "Your internship has ended")}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {status.qualified
                    ? t(
                        `თქვენ მოიყვანეთ ${status.clientCount} კლიენტი. ადმინისტრატორი მალე დაადასტურებს თქვენს დარჩენას გუნდში.`,
                        `You brought in ${status.clientCount} ${status.clientCount === 1 ? "client" : "clients"}. An administrator will soon confirm that you're staying on the team.`
                      )
                    : t(
                        "ამ პერიოდში კლიენტი არ დაფიქსირებულა. საბოლოო გადაწყვეტილებას ადმინისტრატორი მიიღებს.",
                        "No clients were recorded during this period. An administrator will make the final decision."
                      )}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                  {t("დღე", "Day")} {status.day}/{INTERN_DAYS} · {t("დარჩენილი დრო", "Time remaining")}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("დასრულდება", "Ends")}: {formatDate(status.endsAt, { withTime: true })}
                </p>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3" role="timer" aria-live="off">
                <CountdownBlock value={days} label={t("დღე", "Days")} />
                <CountdownBlock value={hours} label={t("საათი", "Hours")} />
                <CountdownBlock value={minutes} label={t("წუთი", "Minutes")} />
                <CountdownBlock value={seconds} label={t("წამი", "Seconds")} />
              </div>
              <div className="mt-5 flex gap-1.5" aria-hidden="true">
                {Array.from({ length: INTERN_DAYS }).map((_, i) => (
                  <span
                    key={i}
                    className={cn("h-1.5 flex-1 rounded-full", i < status.day ? "bg-lumen-strong" : "bg-foreground/10")}
                  />
                ))}
              </div>
              <p className={cn("mt-5 flex items-center gap-2 text-sm font-medium", status.qualified && "text-emerald-800")}>
                {status.qualified ? <CheckCircle2 className="size-4" /> : null}
                {status.qualified
                  ? t(
                      `პირობა შესრულებულია: მოიყვანეთ ${status.clientCount} კლიენტი.`,
                      `Requirement met: you brought in ${status.clientCount} ${status.clientCount === 1 ? "client" : "clients"}.`
                    )
                  : t(
                      `კლიენტები: ${status.clientCount}/${CLIENTS_REQUIRED} — ჯერ კლიენტი არ მოგიყვანიათ.`,
                      `Clients: ${status.clientCount}/${CLIENTS_REQUIRED} — you haven't brought in a client yet.`
                    )}
              </p>
            </>
          )}
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        {status && !status.expired ? <AddClientForm /> : null}

        <section className="space-y-3">
          <h2 className="font-semibold">{t("ჩემი კლიენტები", "My clients")}</h2>
          {clients.isPending ? (
            <Skeleton className="h-32 rounded-2xl" />
          ) : clients.error ? (
            <ErrorState error={clients.error} onRetry={() => void clients.refetch()} />
          ) : !myClients.length ? (
            <EmptyState
              icon={Users}
              title={t("კლიენტები ჯერ არ გყავთ", "You have no clients yet")}
              description={t("როგორც კი კლიენტს მოიყვანთ, დაამატეთ ის აქ.", "As soon as you bring in a client, add them here.")}
            />
          ) : (
            <ul className="divide-y rounded-2xl border bg-card">
              {myClients.map((c) => (
                <li key={c.id} className="px-5 py-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{c.client_name}</p>
                    <span className="shrink-0 text-xs text-muted-foreground">{formatDate(c.created_at)}</span>
                  </div>
                  {c.contact ? <p className="text-sm text-muted-foreground">{c.contact}</p> : null}
                  {c.note ? <p className="mt-1 text-sm whitespace-pre-line text-foreground/80">{c.note}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
