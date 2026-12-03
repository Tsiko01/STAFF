import { useMemo, useState } from "react"
import { CheckCircle2, GraduationCap, Hourglass, Trash2, UserCheck, UserX, XCircle } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useDeleteInternClient, useInternClients, useProfiles, useUpdateRole } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import {
  CLIENTS_REQUIRED,
  INTERN_DAYS,
  formatCountdown,
  internshipStatus,
  useNow,
  type InternshipStatus,
} from "@/lib/internship"
import { cn } from "@/lib/utils"
import type { InternClient, Profile } from "@/types/database"

type Decision = { profile: Profile; keep: boolean }

function StatusBadge({ status }: { status: InternshipStatus }) {
  if (!status.expired) {
    return (
      <Badge variant="outline" className="gap-1 border-lumen/50 bg-lumen-soft text-lumen-strong">
        <Hourglass />
        მიმდინარე · დღე {status.day}/{INTERN_DAYS}
      </Badge>
    )
  }
  return status.qualified ? (
    <Badge variant="outline" className="gap-1 border-emerald-600/30 bg-emerald-50 text-emerald-800">
      <CheckCircle2 />
      ვადა ამოიწურა · პირობა შესრულდა
    </Badge>
  ) : (
    <Badge variant="outline" className="gap-1 border-destructive/30 bg-destructive/5 text-destructive">
      <XCircle />
      ვადა ამოიწურა · კლიენტი არ მოუყვანია
    </Badge>
  )
}

export function AdminInternsPage() {
  const profiles = useProfiles()
  const clients = useInternClients()
  const updateRole = useUpdateRole()
  const deleteClient = useDeleteInternClient()
  const now = useNow()
  const [decision, setDecision] = useState<Decision | null>(null)
  const [clientToDelete, setClientToDelete] = useState<InternClient | null>(null)

  const interns = useMemo(() => {
    const list = (profiles.data ?? [])
      .filter((p) => p.role === "intern")
      .map((p) => ({ profile: p, status: internshipStatus(p, clients.data ?? [], now) }))
    // Decisions waiting first, then by time left.
    return list.sort(
      (a, b) =>
        Number(b.status?.expired ?? false) - Number(a.status?.expired ?? false) ||
        (a.status?.remainingMs ?? 0) - (b.status?.remainingMs ?? 0)
    )
  }, [profiles.data, clients.data, now])

  const awaiting = interns.filter((i) => i.status?.expired).length
  const active = interns.length - awaiting

  const applyDecision = async () => {
    if (!decision) return
    const name = decision.profile.full_name || decision.profile.email
    try {
      await updateRole.mutateAsync({ id: decision.profile.id, role: decision.keep ? "staff" : "pending" })
      toast.success(decision.keep ? `${name} დარჩა გუნდში თანამშრომლად` : `${name}: წვდომა მოხსნილია`)
    } catch (err) {
      toast.error("გადაწყვეტილების შენახვა ვერ მოხერხდა", { description: errorMessage(err) })
      throw err
    }
  }

  const confirmDeleteClient = async () => {
    if (!clientToDelete) return
    try {
      await deleteClient.mutateAsync(clientToDelete.id)
      toast.success(`„${clientToDelete.client_name}“ წაიშალა`)
    } catch (err) {
      toast.error("კლიენტის წაშლა ვერ მოხერხდა", { description: errorMessage(err) })
      throw err
    }
  }

  const isPending = profiles.isPending || clients.isPending
  const error = profiles.error ?? clients.error

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">მიმდინარე სტაჟირებები</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : active}</p>
        </div>
        <div className={cn("rounded-2xl border bg-card p-4", awaiting > 0 && "border-lumen/60 bg-lumen-soft/60")}>
          <p className="text-xs font-medium text-muted-foreground">ელოდება გადაწყვეტილებას</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{isPending ? "–" : awaiting}</p>
        </div>
      </div>

      <AdminCard
        title="სტაჟიორები"
        description={`სტაჟიორის როლის მინიჭებისას ავტომატურად იწყება ${INTERN_DAYS}-დღიანი ათვლა. ამ დროში სულ მცირე ${CLIENTS_REQUIRED} კლიენტი უნდა მოიყვანოს.`}
      >
        {isPending ? (
          <ListSkeletonRows rows={3} />
        ) : error ? (
          <ErrorState
            className="m-5 border-0"
            error={error}
            onRetry={() => {
              void profiles.refetch()
              void clients.refetch()
            }}
          />
        ) : !interns.length ? (
          <EmptyState
            className="m-5"
            icon={GraduationCap}
            title="სტაჟიორები არ არის"
            description="სტაჟიორის დასანიშნად გადადით „თანამშრომლები და როლები“ ჩანართზე და აირჩიეთ როლი „სტაჟიორი“."
          />
        ) : (
          <ul className="divide-y">
            {interns.map(({ profile, status }) => {
              const theirClients = (clients.data ?? []).filter((c) => c.intern_id === profile.id)
              return (
                <li key={profile.id} className={cn("px-5 py-5 sm:px-6", status?.expired && "bg-secondary/40")}>
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar profile={profile} className="size-10" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{profile.full_name || "უსახელო წევრი"}</p>
                        <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
                      </div>
                    </div>

                    {status ? (
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                        <StatusBadge status={status} />
                        <div>
                          <p className="text-xs text-muted-foreground">
                            {status.expired ? "დასრულდა" : "დარჩენილი დრო"}
                          </p>
                          <p className="font-mono font-semibold tabular-nums">
                            {status.expired ? formatDate(status.endsAt, { withTime: true }) : formatCountdown(status.remainingMs)}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">კლიენტები</p>
                          <p className={cn("font-semibold tabular-nums", status.qualified ? "text-emerald-700" : "text-foreground")}>
                            {status.clientCount}/{CLIENTS_REQUIRED}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">დაწყების დრო არ არის ცნობილი</p>
                    )}
                  </div>

                  {theirClients.length ? (
                    <ul className="mt-4 space-y-1.5 rounded-xl border bg-card p-3 text-sm">
                      {theirClients.map((c) => (
                        <li key={c.id} className="flex items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <span className="font-medium">{c.client_name}</span>
                            {c.contact ? <span className="text-muted-foreground"> · {c.contact}</span> : null}
                            {c.note ? <p className="text-xs text-muted-foreground">{c.note}</p> : null}
                          </div>
                          <span className="shrink-0 text-xs text-muted-foreground">{formatDate(c.created_at)}</span>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon-xs"
                                onClick={() => setClientToDelete(c)}
                                aria-label={`წაშლა: ${c.client_name}`}
                                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>წაშლა</TooltipContent>
                          </Tooltip>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {status?.expired ? (
                    <div className="mt-4 flex flex-col gap-2 rounded-xl border border-dashed bg-card p-4 sm:flex-row sm:items-center">
                      <p className="flex-1 text-sm">
                        {status.qualified
                          ? `${INTERN_DAYS} დღე დასრულდა და პირობა შესრულებულია — შეგიძლიათ დატოვოთ გუნდში.`
                          : `${INTERN_DAYS} დღე დასრულდა, კლიენტი არ მოუყვანია.`}
                      </p>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span tabIndex={status.qualified ? undefined : 0}>
                            <Button
                              disabled={!status.qualified}
                              onClick={() => setDecision({ profile, keep: true })}
                              className="w-full sm:w-auto"
                            >
                              <UserCheck data-icon="inline-start" />
                              ბიზნესში დატოვება
                            </Button>
                          </span>
                        </TooltipTrigger>
                        {!status.qualified ? (
                          <TooltipContent>დასატოვებლად საჭიროა სულ მცირე {CLIENTS_REQUIRED} კლიენტი</TooltipContent>
                        ) : null}
                      </Tooltip>
                      <Button
                        variant={status.qualified ? "outline" : "destructive"}
                        onClick={() => setDecision({ profile, keep: false })}
                      >
                        <UserX data-icon="inline-start" />
                        ბიზნესიდან გაშვება
                      </Button>
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </AdminCard>

      <ConfirmDialog
        open={Boolean(decision)}
        onOpenChange={(open) => !open && setDecision(null)}
        title={
          decision?.keep
            ? `${decision.profile.full_name || decision.profile.email} — დავტოვოთ ბიზნესში?`
            : `${decision?.profile.full_name || decision?.profile.email || ""} — გავუშვათ ბიზნესიდან?`
        }
        description={
          decision?.keep
            ? "სტაჟიორი გახდება თანამშრომელი და ათვლა შეწყდება."
            : "პლატფორმაზე წვდომა მოეხსნება. საჭიროების შემთხვევაში მისი ხელახლა დამატება შესაძლებელია „თანამშრომლები და როლები“ ჩანართიდან."
        }
        confirmLabel={decision?.keep ? "ბიზნესში დატოვება" : "ბიზნესიდან გაშვება"}
        destructive={!decision?.keep}
        onConfirm={applyDecision}
      />
      <ConfirmDialog
        open={Boolean(clientToDelete)}
        onOpenChange={(open) => !open && setClientToDelete(null)}
        title={`წავშალოთ „${clientToDelete?.client_name ?? ""}“?`}
        description="კლიენტი აღარ ჩაითვლება სტაჟიორის შედეგში. ამ მოქმედების გაუქმება შეუძლებელია."
        onConfirm={confirmDeleteClient}
      />
    </div>
  )
}
