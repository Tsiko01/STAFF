import { useEffect } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { queryKeys, type ContentTable } from "@/lib/data"
import { supabase } from "@/lib/supabase"

const CONTENT_TABLES: ContentTable[] = [
  "message_categories",
  "message_templates",
  "pricing_packages",
  "payment_options",
  "company_information",
]

/**
 * Refreshes cached data as soon as anyone changes it in Supabase, so admin edits
 * appear on staff pages without a reload. Realtime applies the same RLS policies
 * as normal queries, so nobody receives rows they cannot read.
 */
export function useRealtimeSync(userId: string | undefined) {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!userId) return

    const channel = supabase.channel(`lumen-sync-${userId}`)

    for (const table of CONTENT_TABLES) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        void queryClient.invalidateQueries({ queryKey: queryKeys[table] })
        if (table === "message_categories") {
          void queryClient.invalidateQueries({ queryKey: queryKeys.message_templates })
        }
      })
    }

    channel.on("postgres_changes", { event: "*", schema: "public", table: "intern_clients" }, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_clients })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
    })

    // Submissions and reviews: lists, totals and charts all derive from this table.
    channel.on("postgres_changes", { event: "*", schema: "public", table: "client_submissions" }, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.client_submissions })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
    })

    channel.on("postgres_changes", { event: "*", schema: "public", table: "site_ads" }, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.site_ads })
    })

    // New reminders / decision notices show up in the bell straight away.
    channel.on("postgres_changes", { event: "*", schema: "public", table: "notifications" }, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications(userId) })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
    })

    // Email log (admins see delivery status change from pending to sent).
    channel.on("postgres_changes", { event: "*", schema: "public", table: "email_notifications" }, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.email_notifications })
    })

    // Internship history (awaiting decision, approved, rejected).
    channel.on("postgres_changes", { event: "*", schema: "public", table: "internships" }, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.internships })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
    })

    // Monthly targets (recounted on every approval).
    channel.on("postgres_changes", { event: "*", schema: "public", table: "employee_monthly_performance" }, () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.monthly_performance })
    })

    channel.on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, (payload) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.profiles })
      void queryClient.invalidateQueries({ queryKey: queryKeys.intern_overview })
      // New staff / interns show up in performance and monthly-target views.
      void queryClient.invalidateQueries({ queryKey: queryKeys.client_submissions })
      void queryClient.invalidateQueries({ queryKey: queryKeys.internships })
      void queryClient.invalidateQueries({ queryKey: queryKeys.monthly_performance })
      const changedId =
        (payload.new as { id?: string } | null)?.id ?? (payload.old as { id?: string } | null)?.id
      if (changedId === userId) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.profile(userId) })
      }
    })

    channel.subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [queryClient, userId])
}
