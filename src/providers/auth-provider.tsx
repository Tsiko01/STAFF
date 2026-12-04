import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import type { Session, User } from "@supabase/supabase-js"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { queryKeys } from "@/lib/data"
import { tr } from "@/lib/i18n"
import { getSessionExpiry, isSessionTooOld } from "@/lib/session"
import { supabase } from "@/lib/supabase"
import type { AppRole, Profile } from "@/types/database"

const SESSION_EXPIRED_FLAG = "lumen.sessionExpired"
const SESSION_CHECK_INTERVAL_MS = 15 * 60 * 1000

type AuthContextValue = {
  session: Session | null
  user: User | null
  profile: Profile | null
  role: AppRole | null
  isAdmin: boolean
  /** Any approved member: admin, staff or intern. */
  isStaff: boolean
  isIntern: boolean
  /** True until the stored session has been restored. */
  initializing: boolean
  profileLoading: boolean
  profileError: unknown
  sessionExpiresAt: Date | null
  signInWithGoogle: () => Promise<void>
  signOut: () => Promise<void>
  refetchProfile: () => Promise<unknown>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [initializing, setInitializing] = useState(true)

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setInitializing(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setInitializing(false)
      if (!nextSession) queryClient.clear()
    })

    return () => {
      active = false
      subscription.subscription.unsubscribe()
    }
  }, [queryClient])

  // Ask staff to sign in again roughly every 30 days.
  useEffect(() => {
    if (!session) return

    const check = () => {
      if (isSessionTooOld(session)) {
        sessionStorage.setItem(SESSION_EXPIRED_FLAG, "1")
        void supabase.auth.signOut()
      }
    }

    check()
    const interval = window.setInterval(check, SESSION_CHECK_INTERVAL_MS)
    const onVisible = () => document.visibilityState === "visible" && check()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [session])

  const userId = session?.user.id

  const profileQuery = useQuery({
    queryKey: queryKeys.profile(userId),
    enabled: Boolean(userId),
    queryFn: async (): Promise<Profile | null> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId!)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: { prompt: "select_account" },
      },
    })
    if (error) throw error
  }, [])

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) {
      // Clear the local session even if the server call fails (e.g. offline).
      await supabase.auth.signOut({ scope: "local" })
    }
    queryClient.clear()
  }, [queryClient])

  const profile = profileQuery.data ?? null
  const role = profile?.role ?? null

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      role,
      isAdmin: role === "admin",
      isStaff: role === "admin" || role === "staff" || role === "intern",
      isIntern: role === "intern",
      initializing,
      profileLoading: Boolean(userId) && profileQuery.isPending,
      profileError: profileQuery.error,
      sessionExpiresAt: session ? getSessionExpiry(session) : null,
      signInWithGoogle,
      signOut,
      refetchProfile: profileQuery.refetch,
    }),
    [
      session,
      profile,
      role,
      initializing,
      userId,
      profileQuery.isPending,
      profileQuery.error,
      profileQuery.refetch,
      signInWithGoogle,
      signOut,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>")
  return ctx
}

/** Shows a one-time notice on the sign-in page after a forced 30-day sign-out. */
// eslint-disable-next-line react-refresh/only-export-components
export function consumeSessionExpiredNotice() {
  const expired = sessionStorage.getItem(SESSION_EXPIRED_FLAG) === "1"
  sessionStorage.removeItem(SESSION_EXPIRED_FLAG)
  if (expired) {
    toast.info(tr("უსაფრთხოებისთვის, გთხოვთ, თავიდან შეხვიდეთ.", "For security, please sign in again."), {
      description: tr(
        "LUMEN ყოველ 30 დღეში ერთხელ გთხოვთ Google ანგარიშის დადასტურებას.",
        "LUMEN asks you to confirm your Google account once every 30 days."
      ),
    })
  }
  return expired
}
