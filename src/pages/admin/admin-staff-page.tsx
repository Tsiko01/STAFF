import { useMemo, useState } from "react"
import { Check, GraduationCap, Hourglass, Search, ShieldCheck, UserRound, Users } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useProfiles, useUpdateRole } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"
import type { AppRole, Profile } from "@/types/database"

const ROLE_META: Record<AppRole, { label: string; className: string; icon: typeof UserRound }> = {
  admin: { label: "ადმინი", className: "border-lumen/50 bg-lumen-soft text-lumen-strong", icon: ShieldCheck },
  staff: { label: "თანამშრომელი", className: "", icon: UserRound },
  intern: { label: "სტაჟიორი", className: "border-sky-600/30 bg-sky-50 text-sky-800", icon: GraduationCap },
  pending: { label: "მოლოდინში", className: "border-dashed text-muted-foreground", icon: Hourglass },
}

const ROLE_OPTIONS: { value: AppRole; label: string; hint: string }[] = [
  { value: "staff", label: "თანამშრომელი", hint: "ხედავს თანამშრომლების ყველა გვერდს" },
  { value: "intern", label: "სტაჟიორი", hint: "7-დღიანი გამოსაცდელი ვადა, 1 კლიენტით" },
  { value: "admin", label: "ადმინი", hint: "სრული წვდომა, ადმინ-პანელის ჩათვლით" },
  { value: "pending", label: "წვდომის გარეშე", hint: "ელოდება დადასტურებას / წვდომა მოხსნილია" },
]

type FilterValue = "all" | AppRole

function RoleBadge({ role }: { role: AppRole }) {
  const meta = ROLE_META[role]
  return (
    <Badge variant="outline" className={cn("gap-1", meta.className)}>
      <meta.icon />
      {meta.label}
    </Badge>
  )
}

type PendingChange = { profile: Profile; role: AppRole }

function describeChange({ profile, role }: PendingChange) {
  const name = profile.full_name || profile.email
  if (role === "admin")
    return {
      title: `${name} — დავნიშნოთ ადმინისტრატორად?`,
      description:
        "ადმინისტრატორებს შეუძლიათ შაბლონების, ფასებისა და კომპანიის ინფორმაციის რედაქტირება და ნებისმიერის როლის შეცვლა — თქვენის ჩათვლით.",
      confirm: "ადმინად დანიშვნა",
    }
  if (profile.role === "admin")
    return {
      title: `${name} — მოვხსნათ ადმინის უფლებები?`,
      description:
        role === "staff"
          ? "თანამშრომლების გვერდებზე წვდომა დარჩება, მაგრამ ადმინ-პანელზე წვდომას დაკარგავს."
          : "პლატფორმაზე წვდომას სრულად დაკარგავს, სანამ ვინმე ხელახლა არ დაადასტურებს.",
      confirm: role === "staff" ? "თანამშრომლად შეცვლა" : "წვდომის მოხსნა",
    }
  if (role === "intern")
    return {
      title: `${name} — დავნიშნოთ სტაჟიორად?`,
      description:
        "ავტომატურად დაიწყება 7-დღიანი ათვლა. ამ ვადაში სულ მცირე 1 კლიენტი უნდა მოიყვანოს; ვადის ბოლოს გადაწყვეტილებას „სტაჟიორები“ ჩანართში მიიღებთ.",
      confirm: "სტაჟიორად დანიშვნა",
    }
  if (role === "staff")
    return {
      title: `${name} — დავნიშნოთ თანამშრომლად?`,
      description: "სტაჟირების ათვლა შეწყდება და მიიღებს თანამშრომლის მუდმივ წვდომას.",
      confirm: "თანამშრომლად დანიშვნა",
    }
  return {
    title: `${name} — მოვხსნათ წვდომა?`,
    description: "სისტემაში შესული დარჩება, მაგრამ LUMEN-ის კონტენტს ვერ დაინახავს, სანამ ხელახლა არ დადასტურდება.",
    confirm: "წვდომის მოხსნა",
  }
}

export function AdminStaffPage() {
  const { profile: me } = useAuth()
  const profiles = useProfiles()
  const updateRole = useUpdateRole()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<FilterValue>("all")
  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const counts = useMemo(() => {
    const c: Record<AppRole, number> = { admin: 0, staff: 0, intern: 0, pending: 0 }
    for (const p of profiles.data ?? []) c[p.role] += 1
    return c
  }, [profiles.data])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (profiles.data ?? []).filter(
      (p) =>
        (filter === "all" || p.role === filter) &&
        (!q || `${p.full_name ?? ""} ${p.email}`.toLowerCase().includes(q))
    )
  }, [profiles.data, query, filter])

  const applyRole = async (profile: Profile, role: AppRole) => {
    setBusyId(profile.id)
    try {
      await updateRole.mutateAsync({ id: profile.id, role })
      const name = profile.full_name || profile.email
      toast.success(
        role === "pending"
          ? `${name}: წვდომა მოხსნილია`
          : profile.role === "pending"
            ? `${name}: წვდომა დადასტურებულია`
            : `${name} ახლა ${role === "admin" ? "ადმინია" : role === "intern" ? "სტაჟიორია" : "თანამშრომელია"}`
      )
    } catch (err) {
      toast.error("როლის შეცვლა ვერ მოხერხდა", { description: errorMessage(err) })
      throw err
    } finally {
      setBusyId(null)
    }
  }

  const requestRole = (profile: Profile, role: AppRole) => {
    if (role === profile.role) return
    // Approving a sign-up is low risk; anything else (admin, interns, removing access) is confirmed.
    if (role === "staff" && profile.role === "pending") {
      void applyRole(profile, role).catch(() => undefined)
      return
    }
    setPendingChange({ profile, role })
  }

  const change = pendingChange ? describeChange(pendingChange) : null

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["admin", "ადმინები"],
            ["staff", "თანამშრომლები"],
            ["intern", "სტაჟიორები"],
            ["pending", "ელოდება დადასტურებას"],
          ] as const
        ).map(([role, label]) => (
          <button
            key={role}
            type="button"
            onClick={() => setFilter((f) => (f === role ? "all" : role))}
            className={cn(
              "rounded-2xl border bg-card p-4 text-left transition-colors hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              filter === role && "border-foreground/30 ring-1 ring-foreground/10",
              role === "pending" && counts.pending > 0 && "border-lumen/60 bg-lumen-soft/60"
            )}
            aria-pressed={filter === role}
          >
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{profiles.isPending ? "–" : counts[role]}</p>
          </button>
        ))}
      </div>

      <AdminCard
        title="გუნდის წევრები"
        description="ყველა, ვინც Google-ით შევიდა. ახლად დარეგისტრირებულები აქ ელოდებიან დადასტურებას."
      >
        <div className="flex flex-col gap-2 border-b px-5 py-3 sm:flex-row sm:px-6">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ძებნა სახელით ან ელფოსტით…"
              className="pl-9"
              aria-label="გუნდის წევრების ძებნა"
            />
          </div>
          <Select value={filter} onValueChange={(v) => setFilter(v as FilterValue)}>
            <SelectTrigger className="w-full sm:w-48" aria-label="ფილტრი როლის მიხედვით">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">ყველა როლი</SelectItem>
              <SelectItem value="admin">ადმინები</SelectItem>
              <SelectItem value="staff">თანამშრომლები</SelectItem>
              <SelectItem value="intern">სტაჟიორები</SelectItem>
              <SelectItem value="pending">ელოდება დადასტურებას</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {profiles.isPending ? (
          <ListSkeletonRows rows={5} />
        ) : profiles.error ? (
          <ErrorState className="m-5 border-0" error={profiles.error} onRetry={() => void profiles.refetch()} />
        ) : !profiles.data.length ? (
          <EmptyState className="m-5" icon={Users} title="გუნდის წევრები ჯერ არ არის" />
        ) : !visible.length ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">
            ამ ფილტრებს გუნდის წევრი არ შეესაბამება.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5 sm:pl-6">წევრი</TableHead>
                <TableHead className="hidden md:table-cell">გაწევრიანდა</TableHead>
                <TableHead className="hidden sm:table-cell">როლი</TableHead>
                <TableHead className="w-64 pr-5 text-right sm:pr-6">წვდომა</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((p) => {
                const isMe = p.id === me?.id
                const busy = busyId === p.id
                return (
                  <TableRow key={p.id} className={cn(p.role === "pending" && "bg-lumen-soft/40")}>
                    <TableCell className="max-w-0 pl-5 sm:pl-6">
                      <div className="flex items-center gap-3">
                        <UserAvatar profile={p} className="size-9" />
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 truncate font-medium">
                            <span className="truncate">{p.full_name || "უსახელო წევრი"}</span>
                            {isMe ? (
                              <Badge variant="secondary" className="shrink-0">
                                თქვენ
                              </Badge>
                            ) : null}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{p.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
                      {formatDate(p.created_at)}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <RoleBadge role={p.role} />
                    </TableCell>
                    <TableCell className="pr-5 sm:pr-6">
                      <div className="flex items-center justify-end gap-2">
                        {p.role === "pending" ? (
                          <Button size="sm" onClick={() => requestRole(p, "staff")} disabled={busy}>
                            <Check data-icon="inline-start" />
                            დადასტურება
                          </Button>
                        ) : null}
                        <Select
                          value={p.role}
                          onValueChange={(v) => requestRole(p, v as AppRole)}
                          disabled={isMe || busy}
                        >
                          <SelectTrigger
                            size="sm"
                            className="w-40"
                            aria-label={`როლი: ${p.full_name || p.email}`}
                            title={isMe ? "საკუთარი როლის შეცვლა შეუძლებელია" : undefined}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent align="end">
                            {ROLE_OPTIONS.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                <span className="grid">
                                  <span>{o.label}</span>
                                  <span className="text-xs text-muted-foreground in-data-[slot=select-value]:hidden">
                                    {o.hint}
                                  </span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </AdminCard>

      <p className="text-xs leading-relaxed text-muted-foreground">
        როლებს მონაცემთა ბაზა იცავს და არა მხოლოდ ეს ეკრანი. საკუთარი როლის შეცვლა შეუძლებელია,
        ხოლო LUMEN-ს ყოველთვის ჰყავს სულ მცირე ერთი ადმინისტრატორი.
      </p>

      <ConfirmDialog
        open={Boolean(pendingChange)}
        onOpenChange={(open) => !open && setPendingChange(null)}
        title={change?.title ?? ""}
        description={change?.description ?? ""}
        confirmLabel={change?.confirm ?? "დადასტურება"}
        destructive={pendingChange?.role === "pending" || pendingChange?.profile.role === "admin"}
        onConfirm={() => pendingChange && applyRole(pendingChange.profile, pendingChange.role)}
      />
    </div>
  )
}
