import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { tr } from "@/lib/i18n"
import { supabase } from "@/lib/supabase"
import type {
  AppRole,
  CompanyInfo,
  Database,
  InternClient,
  InternClientInput,
  MessageCategory,
  MessageTemplate,
  PaymentOption,
  PricingPackage,
  Profile,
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
