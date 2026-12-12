import { useEffect, useState } from "react"

import { tr } from "@/lib/i18n"
import type { ClientSubmission, InternClient, Profile } from "@/types/database"

/** The internship lasts exactly this many days from the moment the intern role is assigned (public.intern_trial_days()). */
export const INTERN_DAYS = 7
export const CLIENTS_REQUIRED = 1
/** Approved clients every employee must bring in per calendar month (public.employee_monthly_target()). */
export const MONTHLY_CLIENT_TARGET = 5

const DAY_MS = 24 * 60 * 60 * 1000

export type InternshipStatus = {
  startedAt: Date
  endsAt: Date
  remainingMs: number
  expired: boolean
  /** Clients inside the trial window: legacy entries plus approved submissions. */
  clientCount: number
  /** Submissions inside the window still waiting for an administrator. */
  pendingCount: number
  qualified: boolean
  /** 1-based day of the trial, capped at INTERN_DAYS. */
  day: number
}

/**
 * Null when the profile has no trial (not an intern, or the start time is missing).
 * Mirrors public.intern_overview: only approved submissions count as clients.
 */
export function internshipStatus(
  profile: Pick<Profile, "id" | "intern_started_at">,
  clients: InternClient[],
  now = Date.now(),
  submissions: ClientSubmission[] = []
): InternshipStatus | null {
  if (!profile.intern_started_at) return null
  const startedAt = new Date(profile.intern_started_at)
  const endsAt = new Date(startedAt.getTime() + INTERN_DAYS * DAY_MS)
  const inWindow = (iso: string) => {
    const t = new Date(iso).getTime()
    return t >= startedAt.getTime() && t <= endsAt.getTime()
  }
  const mine = submissions.filter((s) => s.employee_id === profile.id && inWindow(s.created_at))
  const clientCount =
    clients.filter((c) => c.intern_id === profile.id && inWindow(c.created_at)).length +
    mine.filter((s) => s.status === "approved").length
  const pendingCount = mine.filter((s) => s.status === "pending").length
  const remainingMs = Math.max(0, endsAt.getTime() - now)
  return {
    startedAt,
    endsAt,
    remainingMs,
    expired: remainingMs === 0,
    clientCount,
    pendingCount,
    qualified: clientCount >= CLIENTS_REQUIRED,
    day: Math.min(INTERN_DAYS, Math.floor((now - startedAt.getTime()) / DAY_MS) + 1),
  }
}

export function splitDuration(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor((total % 86_400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  }
}

/** e.g. "5 დღე 03:12:09" / "5d 03:12:09" */
export function formatCountdown(ms: number) {
  const { days, hours, minutes, seconds } = splitDuration(ms)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${days}${tr(" დღე", "d")} ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

/** Current time, re-rendered every `intervalMs`. */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}
