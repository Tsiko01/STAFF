import { createClient } from "@supabase/supabase-js"

import type { Database } from "@/types/database"

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
// The publishable (anon) key is safe in the browser: all data is protected by RLS.
// Never put a service-role / secret key in a VITE_ variable.
const publishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

export const isSupabaseConfigured = Boolean(url && publishableKey)

export const supabase = createClient<Database>(
  url ?? "http://localhost:54321",
  publishableKey ?? "missing-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
      storageKey: "lumen.auth",
    },
  }
)
