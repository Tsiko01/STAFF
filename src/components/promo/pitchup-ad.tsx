import { useEffect, useState } from "react"

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useAdEnabled } from "@/lib/data"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

export const PITCHUP_AD_ID = "pitchup"
const PITCHUP_URL = "https://pitchup.ge"
/** How long after someone's first visit the pop-up appears. */
const POPUP_DELAY_MS = 15_000
const POPUP_SEEN_KEY = "lumen.pitchup-ad.seen"

export function PitchUpLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 110 110" className={cn("size-20 shrink-0 sm:size-[110px]", className)} aria-hidden="true">
      <rect width="110" height="110" rx="24" fill="#2563eb" />
      <path
        d="M36 86V26h22a18 18 0 0 1 0 36H36"
        fill="none"
        stroke="#fff"
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M62 86l18-18m-11 0h11v11"
        fill="none"
        stroke="#fb7f4f"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function GoToPitchUp({ className }: { className?: string }) {
  const t = useT()
  return (
    <a
      href={PITCHUP_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-blue-600 px-6 py-3.5 font-semibold text-white transition-colors hover:bg-blue-700",
        className
      )}
    >
      {t("გადადი PitchUp-ზე", "Go to PitchUp")} ↗
    </a>
  )
}

/** The PitchUp ad video: vertical (9:16), 36 seconds, with a voiceover. */
function AdVideo({ className, autoPlay = false }: { className?: string; autoPlay?: boolean }) {
  const t = useT()
  return (
    <figure className={cn("w-full", className)}>
      <video
        src="/pitchup/ad.mp4#t=0.5"
        width={576}
        height={1024}
        autoPlay={autoPlay}
        muted={autoPlay}
        loop
        playsInline
        controls
        preload="metadata"
        className="aspect-[9/16] h-auto w-full rounded-xl bg-slate-200 object-cover"
        aria-label={t(
          "გინდა გაყიდვებში დაიწყო? 4 ნაბიჯი: ისწავლე საფუძვლები, დაწერე შენი pitch, ივარჯიშე, მიიღე შეფასება და გამოასწორე.",
          "Want to get into sales? 4 steps: learn the basics, write your pitch, practice, get scored and fix it."
        )}
      />
      <figcaption className="mt-2 text-center text-xs text-slate-500">
        {t("გაყიდვებში დაწყება 4 ნაბიჯში", "Getting into sales in 4 steps")}
      </figcaption>
    </figure>
  )
}

const HEADLINE = ["გინდა ისწავლო გაყიდვები? დაიწყე PitchUp-ზე.", "Want to learn how to sell? Start on PitchUp."] as const
const TAGLINE = [
  "ივარჯიშე ზარზე, სანამ მნიშვნელოვანი ზარი დაგირეკავს.",
  "Practice the call before the call that matters.",
] as const

/** PitchUp card with the ad video at the bottom of every page, unless an admin turned the ad off. */
export function PitchUpAd() {
  const t = useT()
  if (useAdEnabled(PITCHUP_AD_ID) !== true) return null

  return (
    <aside
      aria-label="PitchUp"
      className="mt-12 flex flex-col gap-8 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:flex-row sm:items-center sm:p-8"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-5 sm:flex-row sm:items-center">
        <PitchUpLogo />
        <div className="min-w-0 flex-1">
          <p className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Pitch<span className="text-blue-600">Up</span>
          </p>
          <p className="mt-2 text-lg font-semibold text-slate-900">{t(...HEADLINE)}</p>
          <p className="mt-2 text-slate-600">{t(...TAGLINE)}</p>
          <GoToPitchUp className="mt-5" />
        </div>
      </div>
      <AdVideo className="mx-auto max-w-[240px] shrink-0 sm:mx-0 sm:w-[220px]" />
    </aside>
  )
}

function popupAlreadySeen() {
  try {
    return localStorage.getItem(POPUP_SEEN_KEY) !== null
  } catch {
    return false
  }
}

/**
 * Pops up the PitchUp ad 15 seconds after someone opens the site for the first
 * time (once per browser). Admins can switch it off in Admin Panel → Ads.
 */
export function PitchUpPopup() {
  const t = useT()
  const enabled = useAdEnabled(PITCHUP_AD_ID)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (enabled !== true || popupAlreadySeen()) return
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(POPUP_SEEN_KEY, new Date().toISOString())
      } catch {
        // Private mode: it just may show again next visit.
      }
      setOpen(true)
    }, POPUP_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [enabled])


  return (
    // If an admin switches the ad off while it's open, it closes.
    <Dialog open={open && enabled === true} onOpenChange={setOpen}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto bg-slate-50 p-0 text-base text-slate-900 sm:max-w-2xl">
        <div className="flex flex-col gap-6 p-5 sm:flex-row sm:items-center sm:p-6">
          <AdVideo autoPlay className="mx-auto max-w-[200px] shrink-0 sm:mx-0 sm:w-[240px] sm:max-w-none" />
          <div className="min-w-0 flex-1 sm:pr-4">
            <PitchUpLogo className="size-14 sm:size-16" />
            <DialogTitle className="mt-4 text-3xl font-bold tracking-tight">
              Pitch<span className="text-blue-600">Up</span>
            </DialogTitle>
            <DialogDescription className="mt-2 text-lg font-semibold text-slate-900">{t(...HEADLINE)}</DialogDescription>
            <p className="mt-2 text-slate-600">{t(...TAGLINE)}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <GoToPitchUp />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-4 py-3 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                {t("მოგვიანებით", "Maybe later")}
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
