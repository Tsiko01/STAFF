import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { tr } from "@/lib/i18n"
import { supabase } from "@/lib/supabase"
import type {
  AppNotification,
  AppRole,
  ClientSubmission,
  ClientSubmissionInput,
  CompanyInfo,
  Database,
  EmailDeliveryPoint,
  EmailNotification,
  EmployeeMonthlyPerformance,
  EmployeePerformance,
  InternClient,
  InternClientInput,
  Internship,
  InternOverview,
  MessageCategory,
  MessageTemplate,
  PaymentOption,
  PricingPackage,
  Profile,
  SeriesGranularity,
  SeriesPoint,
  SiteAd,
} from "@/types/database"

type Tables = Database["public"]["Tables"]

export type ContentTable =
  | "message_categories"
  | "message_templates"
  | "pricing_packages"
  | "payment_options"
  | "company_information"

export const queryKeys = {
  profile: (userId: string | undefined) => ["profile", userId] as const,
  profiles: ["profiles"] as const,
  message_categories: ["message_categories"] as const,
  message_templates: ["message_templates"] as const,
  pricing_packages: ["pricing_packages"] as const,
  payment_options: ["payment_options"] as const,
  company_information: ["company_information"] as const,
  intern_clients: ["intern_clients"] as const,
  intern_overview: ["intern_overview"] as const,
  site_ads: ["site_ads"] as const,
  notifications: (userId: string | undefined) => ["notifications", userId] as const,
  /** Prefix for every submissions-related query (lists, performance, series). */
  client_submissions: ["client_submissions"] as const,
  submissionList: (employeeId: string | null) => ["client_submissions", "list", employeeId] as const,
  employeePerformance: ["client_submissions", "performance"] as const,
  submissionSeries: (employeeId: string | null, granularity: SeriesGranularity, points: number) =>
    ["client_submissions", "series", employeeId, granularity, points] as const,
  /** Prefix for every monthly-target query (public.employee_monthly_performance). */
  monthly_performance: ["employee_monthly_performance"] as const,
  monthlyPerformance: (employeeId: string | null) => ["employee_monthly_performance", employeeId] as const,
  /** Prefix for every internship-history query (public.internships). */
  internships: ["internships"] as const,
  internshipHistory: (userId: string | null) => ["internships", userId] as const,
  /** Prefix for every automated-email query. */
  email_notifications: ["email_notifications"] as const,
  emailNotifications: (userId: string | null) => ["email_notifications", userId] as const,
  emailSeries: (months: number) => ["email_notifications", "series", months] as const,
}

// -----------------------------------------------------------------------------
// Queries
// -----------------------------------------------------------------------------

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.message_categories,
    queryFn: async (): Promise<MessageCategory[]> => {
      const { data, error } = await supabase
        .from("message_categories")
        .select("*")
        .order("sort_order")
        .order("name")
      if (error) throw error
      return data
    },
  })
}

export function useTemplates() {
  return useQuery({
    queryKey: queryKeys.message_templates,
    queryFn: async (): Promise<MessageTemplate[]> => {
      const { data, error } = await supabase
        .from("message_templates")
        .select("*")
        .order("sort_order")
        .order("created_at")
      if (error) throw error
      return data
    },
  })
}

export function usePackages() {
  return useQuery({
    queryKey: queryKeys.pricing_packages,
    queryFn: async (): Promise<PricingPackage[]> => {
      const { data, error } = await supabase
        .from("pricing_packages")
        .select("*")
        .order("sort_order")
        .order("price")
      if (error) throw error
      // numeric columns arrive as strings from PostgREST in some setups
      return data.map((p) => ({ ...p, price: Number(p.price) }))
    },
  })
}

export function usePaymentOptions() {
  return useQuery({
    queryKey: queryKeys.payment_options,
    queryFn: async (): Promise<PaymentOption[]> => {
      const { data, error } = await supabase
        .from("payment_options")
        .select("*")
        .order("sort_order")
        .order("created_at")
      if (error) throw error
      return data
    },
  })
}

export function useCompanyInfo() {
  return useQuery({
    queryKey: queryKeys.company_information,
    queryFn: async (): Promise<CompanyInfo[]> => {
      const { data, error } = await supabase
        .from("company_information")
        .select("*")
        .order("sort_order")
        .order("created_at")
      if (error) throw error
      return data
    },
  })
}

/** Admin only — RLS returns just the caller's own row for anyone else. */
export function useProfiles(enabled = true) {
  return useQuery({
    queryKey: queryKeys.profiles,
    enabled,
    queryFn: async (): Promise<Profile[]> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false })
      if (error) throw error
      return data
    },
  })
}

/** Interns get their own clients (RLS); admins get everyone's. */
export function useInternClients(enabled = true) {
  return useQuery({
    queryKey: queryKeys.intern_clients,
    enabled,
    queryFn: async (): Promise<InternClient[]> => {
      const { data, error } = await supabase
        .from("intern_clients")
        .select("*")
        .order("created_at", { ascending: false })
      if (error) throw error
      return data
    },
  })
}

/** Server-side trial status (reminders sent etc.). Admins see every intern. */
export function useInternOverview(enabled = true) {
  return useQuery({
    queryKey: queryKeys.intern_overview,
    enabled,
    queryFn: async (): Promise<InternOverview[]> => {
      const { data, error } = await supabase.from("intern_overview").select("*")
      if (error) throw error
      return data
    },
  })
}

/** The signed-in user's latest notifications (RLS: only their own). */
export function useNotifications(userId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.notifications(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<AppNotification[]> => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(30)
      if (error) throw error
      return data
    },
  })
}

/**
 * Client submissions, newest first. RLS decides what comes back: members get
 * only their own; admins get everyone's (or one person's with `employeeId`).
 */
export function useClientSubmissions({ employeeId = null, enabled = true }: { employeeId?: string | null; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.submissionList(employeeId),
    enabled,
    queryFn: async (): Promise<ClientSubmission[]> => {
      let query = supabase.from("client_submissions").select("*")
      if (employeeId) query = query.eq("employee_id", employeeId)
      const { data, error } = await query.order("created_at", { ascending: false })
      if (error) throw error
      return data
    },
  })
}

/** Per-person totals computed by the database (public.employee_performance). */
export function useEmployeePerformance(enabled = true) {
  return useQuery({
    queryKey: queryKeys.employeePerformance,
    enabled,
    queryFn: async (): Promise<EmployeePerformance[]> => {
      const { data, error } = await supabase.from("employee_performance").select("*")
      if (error) throw error
      return data.map((row) => ({
        ...row,
        // numeric columns may arrive as strings
        approval_rate: row.approval_rate === null ? null : Number(row.approval_rate),
        rejection_rate: row.rejection_rate === null ? null : Number(row.rejection_rate),
      }))
    },
  })
}

/** Chart buckets for one person, or the whole company (`null`, admins only). */
export function useSubmissionSeries(employeeId: string | null, granularity: SeriesGranularity, points: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.submissionSeries(employeeId, granularity, points),
    enabled,
    placeholderData: (previous) => previous,
    queryFn: async (): Promise<SeriesPoint[]> => {
      const { data, error } = await supabase.rpc("client_submission_series", {
        p_employee: employeeId,
        p_granularity: granularity,
        p_points: points,
      })
      if (error) throw error
      return data
    },
  })
}

/** Monthly target rows, newest month first: one employee's, or everyone's (`null`, admins only). */
export function useMonthlyPerformance(employeeId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.monthlyPerformance(employeeId),
    enabled,
    queryFn: async (): Promise<EmployeeMonthlyPerformance[]> => {
      let query = supabase.from("employee_monthly_performance").select("*")
      if (employeeId) query = query.eq("employee_id", employeeId)
      const { data, error } = await query.order("month_start", { ascending: false }).limit(1000)
      if (error) throw error
      return data
    },
  })
}

/** Internship history, newest first: one person's, or everyone's (`null`, admins only). */
export function useInternships(userId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.internshipHistory(userId),
    enabled,
    queryFn: async (): Promise<Internship[]> => {
      let query = supabase.from("internships").select("*")
      if (userId) query = query.eq("user_id", userId)
      const { data, error } = await query.order("started_at", { ascending: false }).limit(1000)
      if (error) throw error
      return data
    },
  })
}

/** Sent / failed / pending / skipped emails per month (admins only). */
export function useEmailDeliverySeries(months = 6, enabled = true) {
  return useQuery({
    queryKey: queryKeys.emailSeries(months),
    enabled,
    queryFn: async (): Promise<EmailDeliveryPoint[]> => {
      const { data, error } = await supabase.rpc("email_delivery_series", { p_months: months })
      if (error) throw error
      return data ?? []
    },
  })
}

/** Automated email log, newest first: one person's, or everyone's (`null`, admins only). */
export function useEmailNotifications(userId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.emailNotifications(userId),
    enabled,
    queryFn: async (): Promise<EmailNotification[]> => {
      let query = supabase.from("email_notifications").select("*")
      if (userId) query = query.eq("user_id", userId)
      const { data, error } = await query.order("created_at", { ascending: false }).limit(500)
      if (error) throw error
      return data
    },
  })
}

// -----------------------------------------------------------------------------
// Mutations
// -----------------------------------------------------------------------------

// All content tables share `id`; narrowing the name to one table keeps the
// builder's types usable while values are typed per-table by the callers.
const fromContent = (table: ContentTable) => supabase.from(table as "payment_options")

export function useSaveRow<T extends ContentTable>(table: T) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, values }: { id?: string; values: Tables[T]["Insert"] }) => {
      const { error } = id
        ? await fromContent(table).update(values as never).eq("id", id)
        : await fromContent(table).insert(values as never)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys[table] }),
  })
}

export function useDeleteRow(table: ContentTable) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      // `count` lets us notice when RLS silently filtered the delete.
      const { error, count } = await fromContent(table)
        .delete({ count: "exact" })
        .eq("id", id)
      if (error) throw error
      if (count === 0) throw new Error(tr("ეს ჩანაწერი აღარ არსებობს, ან მისი წაშლის უფლება არ გაქვთ.", "This entry no longer exists, or you don't have permission to delete it."))
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys[table] })
      // Deleting a category un-assigns its templates (ON DELETE SET NULL).
      if (table === "message_categories") {
        await queryClient.invalidateQueries({ queryKey: queryKeys.message_templates })
      }
    },
  })
}

export function useUpdateRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, role }: { id: string; role: AppRole }) => {
      const { data, error } = await supabase
        .from("profiles")
        .update({ role })
        .eq("id", id)
        .select("id")
      if (error) throw error
      if (!data?.length) throw new Error(tr("ამ როლის შეცვლის უფლება არ გაქვთ.", "You don't have permission to change this role."))
    },
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.profiles })
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile(id) })
    },
  })
}

export function useAddInternClient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (values: InternClientInput) => {
      const { error } = await supabase.from("intern_clients").insert(values)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.intern_clients }),
  })
}

export function useDeleteInternClient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("intern_clients")
        .delete({ count: "exact" })
        .eq("id", id)
      if (error) throw error
      if (count === 0) throw new Error(tr("ეს ჩანაწერი აღარ არსებობს, ან მისი წაშლის უფლება არ გაქვთ.", "This entry no longer exists, or you don't have permission to delete it."))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.intern_clients }),
  })
}

export function useMarkNotificationsRead(userId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    /** Pass ids to mark specific notifications, or nothing to mark all. */
    mutationFn: async (ids?: string[]) => {
      let query = supabase
        .from("notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("user_id", userId!)
        .is("read_at", null)
      if (ids) query = query.in("id", ids)
      const { error } = await query
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.notifications(userId) }),
  })
}

/** Approve (→ staff) or reject (→ pending) an intern from day 7 on. Rules are enforced by the database. */
export function useDecideIntern() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, keep }: { id: string; keep: boolean }) => {
      const { error } = await supabase.rpc("decide_intern", { p_intern: id, p_keep: keep })
      if (error) throw error
    },
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.profiles })
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile(id) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
      void queryClient.invalidateQueries({ queryKey: queryKeys.internships })
      void queryClient.invalidateQueries({ queryKey: queryKeys.monthly_performance })
      void queryClient.invalidateQueries({ queryKey: queryKeys.email_notifications })
      void queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
  })
}

/** Admins: delete a member's account. Their history (clients, internships, results, emails) is kept. */
export function useDeleteMember() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("delete_member", { p_user: id })
      if (error) throw error
    },
    onSuccess: () => {
      for (const key of [
        queryKeys.profiles,
        queryKeys.intern_overview,
        queryKeys.internships,
        queryKeys.monthly_performance,
        queryKeys.email_notifications,
        queryKeys.client_submissions,
      ])
        void queryClient.invalidateQueries({ queryKey: key })
    },
  })
}

/** Admins: send a failed email again (`id`), or every failed one that is still current (`null`). */
export function useRetryEmails() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string | null): Promise<number> => {
      const { data, error } = await supabase.rpc("retry_email_notifications", { p_id: id })
      if (error) throw error
      return data ?? 0
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.email_notifications }),
  })
}

export function useUpdateOwnName() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, fullName }: { id: string; fullName: string }) => {
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName.trim() || null })
        .eq("id", id)
      if (error) throw error
    },
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.profile(id) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.profiles })
    },
  })
}

/** Registers a client for verification. The database always stores it as pending. */
export function useSubmitClient() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (values: ClientSubmissionInput) => {
      const { data, error } = await supabase.from("client_submissions").insert(values).select().single()
      if (error) throw error
      return data
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.client_submissions })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
    },
  })
}

/** Withdraws one of your own submissions while it is still pending (RLS enforces both). */
export function useWithdrawSubmission() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error, count } = await supabase
        .from("client_submissions")
        .delete({ count: "exact" })
        .eq("id", id)
      if (error) throw error
      if (count === 0)
        throw new Error(tr("ეს განაცხადი უკვე განხილულია ან აღარ არსებობს.", "This submission has already been reviewed or no longer exists."))
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.client_submissions })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
    },
  })
}

/** Approve or reject a pending submission (admins only; the database allows it exactly once). */
export function useReviewSubmission() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, approve, reason }: { id: string; approve: boolean; reason?: string }) => {
      const { data, error } = await supabase.rpc("review_client_submission", {
        p_submission: id,
        p_approve: approve,
        p_reason: reason?.trim() || null,
      })
      if (error) throw error
      return data
    },
    onSettled: () => {
      // Also after an error: another admin may have reviewed it first.
      void queryClient.invalidateQueries({ queryKey: queryKeys.client_submissions })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
      void queryClient.invalidateQueries({ queryKey: ["notifications"] })
    },
  })
}

// -----------------------------------------------------------------------------
// Ads (Admin Panel → Ads)
// -----------------------------------------------------------------------------

export function useSiteAds(enabled = true) {
  return useQuery({
    queryKey: queryKeys.site_ads,
    queryFn: async (): Promise<SiteAd[]> => {
      const { data, error } = await supabase.from("site_ads").select("*").order("id")
      if (error) throw error
      return data
    },
    enabled,
    retry: 1,
  })
}

/**
 * Whether an ad should show. Ads are on unless an admin switched them off, so a
 * missing row (or a database that hasn't run the ads migration yet) means "on".
 * Returns undefined while loading so nothing flashes before the answer is known.
 */
export function useAdEnabled(id: string): boolean | undefined {
  const ads = useSiteAds()
  if (ads.isError) return true
  if (!ads.data) return undefined
  return ads.data.find((ad) => ad.id === id)?.enabled ?? true
}

export function useSetAdEnabled() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, enabled }: { id: string; enabled: boolean }) => {
      const { data, error } = await supabase.from("site_ads").update({ enabled }).eq("id", id).select()
      if (error) throw error
      if (!data?.length) throw new Error(tr("რეკლამა ვერ მოიძებნა.", "Ad not found."))
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.site_ads }),
  })
}
