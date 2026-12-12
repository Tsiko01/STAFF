import { useMemo, useState } from "react"
import { Check, GraduationCap, Hourglass, Search, ShieldCheck, Trash2, UserRound, UserX, Users } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { DatabaseUpdateNotice, EmptyState, ErrorState } from "@/components/common/states"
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
import { useDeleteMember, useProfiles, useUpdateRole } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { tr, useT, type Text } from "@/lib/i18n"
import { INTERN_DAYS } from "@/lib/internship"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"
import type { AppRole, Profile } from "@/types/database"

const ROLE_META: Record<AppRole, { label: Text; className: string; icon: typeof UserRound }> = {
  admin: { label: ["ადმინი", "Admin"], className: "border-lumen/50 bg-lumen-soft text-lumen-strong", icon: ShieldCheck },
  staff: { label: ["თანამშრომელი", "Staff"], className: "", icon: UserRound },
  intern: { label: ["სტაჟიორი", "Intern"], className: "border-sky-600/30 bg-sky-50 text-sky-800", icon: GraduationCap },
  pending: { label: ["მოლოდინში", "Pending"], className: "border-dashed text-muted-foreground", icon: Hourglass },
}

const ROLE_OPTIONS: { value: AppRole; label: Text; hint: Text }[] = [
  { value: "staff", label: ["თანამშრომელი", "Staff"], hint: ["ხედავს თანამშრომლების ყველა გვერდს", "Sees all staff pages"] },
  { value: "intern", label: ["სტაჟიორი", "Intern"], hint: [`${INTERN_DAYS}-დღიანი გამოსაცდელი ვადა, 1 კლიენტით`, `${INTERN_DAYS}-day trial, with 1 client`] },
  { value: "admin", label: ["ადმინი", "Admin"], hint: ["სრული წვდომა, ადმინ-პანელის ჩათვლით", "Full access, including the admin panel"] },
  { value: "pending", label: ["წვდომის გარეშე", "No access"], hint: ["ელოდება დადასტურებას / წვდომა მოხსნილია", "Awaiting approval / access removed"] },
]

type FilterValue = "all" | AppRole

function RoleBadge({ role }: { role: AppRole }) {
  const meta = ROLE_META[role]
  const t = useT()
  return (
    <Badge variant="outline" className={cn("gap-1", meta.className)}>
      <meta.icon />
      {t(...meta.label)}
    </Badge>
  )
}

type PendingChange = { profile: Profile; role: AppRole }

function describeChange({ profile, role }: PendingChange) {
  const name = profile.full_name || profile.email
  if (role === "admin")
    return {
      title: tr(`${name} — დავნიშნოთ ადმინისტრატორად?`, `Make ${name} an administrator?`),
      description: tr(
        "ადმინისტრატორებს შეუძლიათ შაბლონების, ფასებისა და კომპანიის ინფორმაციის რედაქტირება და ნებისმიერის როლის შეცვლა — თქვენის ჩათვლით.",
        "Administrators can edit templates, pricing and company information, and change anyone's role — including yours."
      ),
      confirm: tr("ადმინად დანიშვნა", "Make admin"),
    }
  if (profile.role === "admin")
    return {
      title: tr(`${name} — მოვხსნათ ადმინის უფლებები?`, `Remove admin rights from ${name}?`),
      description:
        role === "staff"
          ? tr(
              "თანამშრომლების გვერდებზე წვდომა დარჩება, მაგრამ ადმინ-პანელზე წვდომას დაკარგავს.",
              "They'll keep access to the staff pages but lose access to the admin panel."
            )
          : tr(
              "პლატფორმაზე წვდომას სრულად დაკარგავს, სანამ ვინმე ხელახლა არ დაადასტურებს.",
              "They'll lose all access to the platform until someone approves them again."
            ),
      confirm: role === "staff" ? tr("თანამშრომლად შეცვლა", "Change to staff") : tr("წვდომის მოხსნა", "Remove access"),
    }
  if (role === "intern")
    return {
      title: tr(`${name} — დავნიშნოთ სტაჟიორად?`, `Make ${name} an intern?`),
      description: tr(
        `ავტომატურად დაიწყება ${INTERN_DAYS}-დღიანი ათვლა. ამ ვადაში სულ მცირე 1 კლიენტი უნდა მოიყვანოს; ვადის ბოლოს გადაწყვეტილებას „სტაჟიორები“ ჩანართში მიიღებთ.`,
        `A ${INTERN_DAYS}-day countdown starts automatically. They must bring in at least 1 client in that time; when it ends, you'll decide in the "Interns" tab.`
      ),
      confirm: tr("სტაჟიორად დანიშვნა", "Make intern"),
    }
  if (role === "staff")
    return {
      title: tr(`${name} — დავნიშნოთ თანამშრომლად?`, `Make ${name} a staff member?`),
      description: tr(
        "სტაჟირების ათვლა შეწყდება და მიიღებს თანამშრომლის მუდმივ წვდომას.",
        "The internship countdown stops and they get permanent staff access."
      ),
      confirm: tr("თანამშრომლად დანიშვნა", "Make staff"),
    }
  return {
    title: tr(`${name} — მოვხსნათ წვდომა?`, `Remove access for ${name}?`),
    description: tr(
      "სისტემაში შესული დარჩება, მაგრამ LUMEN-ის კონტენტს ვერ დაინახავს, სანამ ხელახლა არ დადასტურდება.",
      "They'll stay signed in but won't see any LUMEN content until they're approved again."
    ),
    confirm: tr("წვდომის მოხსნა", "Remove access"),
  }
}

export function AdminStaffPage() {
  const { profile: me } = useAuth()
  const profiles = useProfiles()
  const updateRole = useUpdateRole()
  const deleteMember = useDeleteMember()
  const [toDelete, setToDelete] = useState<Profile | null>(null)
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<FilterValue>("all")
  const [pendingChange, setPendingChange] = useState<PendingChange | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const t = useT()

  // Deleted members keep a record (for history) but are not part of the team.
  const active = useMemo(() => (profiles.data ?? []).filter((p) => !p.deleted_at), [profiles.data])
  const deleted = useMemo(
    () =>
      (profiles.data ?? [])
        .filter((p) => p.deleted_at)
        .sort((a, b) => (b.deleted_at ?? "").localeCompare(a.deleted_at ?? "")),
    [profiles.data]
  )
  // Member deletion needs migration 20261207000000 (profiles.deleted_at +
  // delete_member). `select *` returns that column only once it exists.
  const deletionAvailable = (profiles.data ?? []).some((p) => "deleted_at" in p)
  const nameOf = (id: string | null | undefined) => {
    const p = (profiles.data ?? []).find((x) => x.id === id)
    return p ? p.full_name || p.email : "—"
  }

  const counts = useMemo(() => {
    const c: Record<AppRole, number> = { admin: 0, staff: 0, intern: 0, pending: 0 }
    for (const p of active) c[p.role] += 1
    return c
  }, [active])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return active.filter(
      (p) =>
        (filter === "all" || p.role === filter) &&
        (!q || `${p.full_name ?? ""} ${p.email}`.toLowerCase().includes(q))
    )
  }, [active, query, filter])

  const applyRole = async (profile: Profile, role: AppRole) => {
    setBusyId(profile.id)
    try {
      await updateRole.mutateAsync({ id: profile.id, role })
      const name = profile.full_name || profile.email
      toast.success(
        role === "pending"
          ? t(`${name}: წვდომა მოხსნილია`, `${name}: access removed`)
          : profile.role === "pending"
            ? t(`${name}: წვდომა დადასტურებულია`, `${name}: access approved`)
            : t(
                `${name} ახლა ${role === "admin" ? "ადმინია" : role === "intern" ? "სტაჟიორია" : "თანამშრომელია"}`,
                `${name} is now ${role === "admin" ? "an admin" : role === "intern" ? "an intern" : "a staff member"}`
              )
      )
    } catch (err) {
      toast.error(t("როლის შეცვლა ვერ მოხერხდა", "Couldn't change role"), { description: errorMessage(err) })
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

  const confirmDelete = async () => {
    if (!toDelete) return
    const name = toDelete.full_name || toDelete.email
    try {
      await deleteMember.mutateAsync(toDelete.id)
      toast.success(t(`${name} წაიშალა`, `${name} deleted`), {
        description: t("წვდომა მოიხსნა; კლიენტები და ისტორია შენახულია.", "Access removed; clients and history are kept."),
      })
    } catch (err) {
      toast.error(t("წევრის წაშლა ვერ მოხერხდა", "Couldn't delete the member"), { description: errorMessage(err) })
      throw err
    }
  }

  const change = pendingChange ? describeChange(pendingChange) : null

  return (
    <div className="space-y-6">
      {profiles.data && !deletionAvailable ? (
        <DatabaseUpdateNotice compact feature={t("წევრების წაშლა", "Deleting members")} />
      ) : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["admin", t("ადმინები", "Admins")],
            ["staff", t("თანამშრომლები", "Staff")],
            ["intern", t("სტაჟიორები", "Interns")],
            ["pending", t("ელოდება დადასტურებას", "Awaiting approval")],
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
        title={t("გუნდის წევრები", "Team members")}
        description={t(
          "ყველა, ვინც Google-ით შევიდა. ახლად დარეგისტრირებულები აქ ელოდებიან დადასტურებას.",
          "Everyone who has signed in with Google. New sign-ups wait here for approval."
        )}
      >
        <div className="flex flex-col gap-2 border-b px-5 py-3 sm:flex-row sm:px-6">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("ძებნა სახელით ან ელფოსტით…", "Search by name or email…")}
              className="pl-9"
              aria-label={t("გუნდის წევრების ძებნა", "Search team members")}
            />
          </div>
          <Select value={filter} onValueChange={(v) => setFilter(v as FilterValue)}>
            <SelectTrigger className="w-full sm:w-48" aria-label={t("ფილტრი როლის მიხედვით", "Filter by role")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("ყველა როლი", "All roles")}</SelectItem>
              <SelectItem value="admin">{t("ადმინები", "Admins")}</SelectItem>
              <SelectItem value="staff">{t("თანამშრომლები", "Staff")}</SelectItem>
              <SelectItem value="intern">{t("სტაჟიორები", "Interns")}</SelectItem>
              <SelectItem value="pending">{t("ელოდება დადასტურებას", "Awaiting approval")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {profiles.isPending ? (
          <ListSkeletonRows rows={5} />
        ) : profiles.error ? (
          <ErrorState className="m-5 border-0" error={profiles.error} onRetry={() => void profiles.refetch()} />
        ) : !active.length ? (
          <EmptyState className="m-5" icon={Users} title={t("გუნდის წევრები ჯერ არ არის", "No team members yet")} />
        ) : !visible.length ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">
            {t("ამ ფილტრებს გუნდის წევრი არ შეესაბამება.", "No team members match these filters.")}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5 sm:pl-6">{t("წევრი", "Member")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("გაწევრიანდა", "Joined")}</TableHead>
                <TableHead className="hidden sm:table-cell">{t("როლი", "Role")}</TableHead>
                <TableHead className="w-64 pr-5 text-right sm:pr-6">{t("წვდომა", "Access")}</TableHead>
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
                            <span className="truncate">{p.full_name || t("უსახელო წევრი", "Unnamed member")}</span>
                            {isMe ? (
                              <Badge variant="secondary" className="shrink-0">
                                {t("თქვენ", "You")}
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
                            {t("დადასტურება", "Approve")}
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
                            aria-label={`${t("როლი", "Role")}: ${p.full_name || p.email}`}
                            title={isMe ? t("საკუთარი როლის შეცვლა შეუძლებელია", "You can't change your own role") : undefined}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent align="end">
                            {ROLE_OPTIONS.map((o) => (
                              <SelectItem key={o.value} value={o.value}>
                                <span className="grid">
                                  <span>{t(...o.label)}</span>
                                  <span className="text-xs text-muted-foreground in-data-[slot=select-value]:hidden">
                                    {t(...o.hint)}
                                  </span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span tabIndex={isMe || !deletionAvailable ? 0 : undefined}>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                disabled={isMe || busy || !deletionAvailable}
                                onClick={() => setToDelete(p)}
                                aria-label={`${t("წევრის წაშლა", "Delete member")}: ${p.full_name || p.email}`}
                                className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 />
                              </Button>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent>
                            {isMe
                              ? t("საკუთარი ანგარიშის წაშლა შეუძლებელია", "You can't delete your own account")
                              : !deletionAvailable
                                ? t("წაშლისთვის საჭიროა მონაცემთა ბაზის განახლება", "Deleting needs a database update")
                                : t("წევრის წაშლა", "Delete member")}
                          </TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </AdminCard>

      {deleted.length ? (
        <AdminCard
          title={t("წაშლილი წევრები", "Deleted members")}
          description={t(
            "მათ აღარ აქვთ წვდომა. მათი კლიენტები, სტაჟირება და შედეგები ისტორიაში რჩება. თუ ისევ შევლენ Google-ით, ახალ მომხმარებლად დაელოდებიან დადასტურებას.",
            "They no longer have access. Their clients, internship and results stay in the history. If they sign in with Google again, they wait for approval as a new user."
          )}
        >
          <ul className="divide-y">
            {deleted.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm sm:px-6">
                <UserX className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{p.full_name || t("უსახელო წევრი", "Unnamed member")}</span>
                  <span className="text-muted-foreground"> · {p.email}</span>
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {t("წაიშალა", "Deleted")} {formatDate(p.deleted_at!, { withTime: true })}
                  {p.deleted_by ? ` · ${nameOf(p.deleted_by)}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </AdminCard>
      ) : null}

      <p className="text-xs leading-relaxed text-muted-foreground">
        {t(
          "როლებს მონაცემთა ბაზა იცავს და არა მხოლოდ ეს ეკრანი. საკუთარი როლის შეცვლა შეუძლებელია, ხოლო LUMEN-ს ყოველთვის ჰყავს სულ მცირე ერთი ადმინისტრატორი.",
          "Roles are protected by the database, not just this screen. You can't change your own role, and LUMEN always keeps at least one administrator."
        )}
      </p>

      <ConfirmDialog
        open={Boolean(pendingChange)}
        onOpenChange={(open) => !open && setPendingChange(null)}
        title={change?.title ?? ""}
        description={change?.description ?? ""}
        confirmLabel={change?.confirm ?? t("დადასტურება", "Confirm")}
        destructive={pendingChange?.role === "pending" || pendingChange?.profile.role === "admin"}
        onConfirm={() => pendingChange && applyRole(pendingChange.profile, pendingChange.role)}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={t(
          `წავშალოთ ${toDelete?.full_name || toDelete?.email || ""}?`,
          `Delete ${toDelete?.full_name || toDelete?.email || ""}?`
        )}
        description={t(
          "ანგარიში და Google-ით შესვლა წაიშლება და წვდომა მაშინვე მოიხსნება. მიმდინარე სტაჟირება შეწყდება, შეხსენებები აღარ გაიგზავნება. კლიენტები, შედეგები და ისტორია შენახული დარჩება. ამ მოქმედების გაუქმება შეუძლებელია.",
          "The account and its Google sign-in are deleted and access is removed immediately. A running internship ends and no more reminders are sent. Clients, results and history are kept. This can't be undone."
        )}
        confirmLabel={t("წაშლა", "Delete")}
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  )
}
