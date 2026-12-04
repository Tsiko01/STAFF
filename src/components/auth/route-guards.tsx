import { Navigate, Outlet, useLocation } from "react-router"

import { FullScreenLoader } from "@/components/common/full-screen-loader"
import { useT } from "@/lib/i18n"
import { AccessProblemPage } from "@/pages/access-problem-page"
import { PendingAccessPage } from "@/pages/pending-access-page"
import { useAuth } from "@/providers/auth-provider"

/** Signed-in, approved members only (staff or admin). */
export function RequireStaff() {
  const location = useLocation()
  const t = useT()
  const { session, initializing, profile, profileLoading, profileError, isStaff, refetchProfile } =
    useAuth()

  if (initializing) return <FullScreenLoader />

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  if (profileLoading) return <FullScreenLoader label={t("თქვენი სამუშაო სივრცე იტვირთება…", "Loading your workspace…")} />

  if (profileError) {
    return <AccessProblemPage kind="error" error={profileError} onRetry={() => void refetchProfile()} />
  }

  if (!profile) return <AccessProblemPage kind="missing-profile" onRetry={() => void refetchProfile()} />

  if (!isStaff) return <PendingAccessPage />

  return <Outlet />
}

/**
 * Admin routes. This only controls what is rendered — the database enforces
 * the same rule through RLS, so hiding the UI is never the only protection.
 */
export function RequireAdmin() {
  const { isAdmin } = useAuth()
  if (!isAdmin) return <Navigate to="/" replace />
  return <Outlet />
}
