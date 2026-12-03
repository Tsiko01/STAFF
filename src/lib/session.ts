import type { Session } from "@supabase/supabase-js"

/** Staff must sign in with Google again after this many days. */
export const REAUTH_AFTER_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

type AmrEntry = { method?: string; timestamp?: number }

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split(".")[1]
    if (!part) return null
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/"))
    return JSON.parse(json) as Record<string, unknown>
  } catch {
    return null
  }
}

/**
 * When the user actually authenticated with Google.
 *
 * The `amr` claim in Supabase access tokens records the original sign-in time
 * and is carried over unchanged when tokens are refreshed, so it marks the start
 * of the session rather than the last refresh.
 */
export function getAuthenticatedAt(session: Session): Date | null {
  const payload = decodeJwtPayload(session.access_token)
  const amr = payload?.amr
  if (Array.isArray(amr)) {
    const times = (amr as AmrEntry[])
      .map((entry) => entry.timestamp)
      .filter((t): t is number => typeof t === "number")
    if (times.length) return new Date(Math.max(...times) * 1000)
  }
  const lastSignIn = session.user.last_sign_in_at
  return lastSignIn ? new Date(lastSignIn) : null
}

export function getSessionExpiry(session: Session): Date | null {
  const authenticatedAt = getAuthenticatedAt(session)
  return authenticatedAt
    ? new Date(authenticatedAt.getTime() + REAUTH_AFTER_DAYS * DAY_MS)
    : null
}

export function isSessionTooOld(session: Session): boolean {
  const expiry = getSessionExpiry(session)
  return expiry ? Date.now() >= expiry.getTime() : false
}

const RETURN_TO_KEY = "lumen.returnTo"

export function rememberReturnTo(path: string) {
  if (path && path.startsWith("/") && !path.startsWith("//") && path !== "/login") {
    sessionStorage.setItem(RETURN_TO_KEY, path)
  }
}

export function consumeReturnTo(): string {
  const path = sessionStorage.getItem(RETURN_TO_KEY)
  sessionStorage.removeItem(RETURN_TO_KEY)
  return path && path.startsWith("/") && !path.startsWith("//") ? path : "/"
}
