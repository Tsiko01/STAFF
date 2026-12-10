import { useT } from "@/lib/i18n"

const PITCHUP_URL = "https://pitchup.ge"

function PitchUpLogo() {
  return (
    <svg viewBox="0 0 110 110" className="size-20 shrink-0 sm:size-[110px]" aria-hidden="true">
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

/** PitchUp promo card with a tutorial video, shown at the bottom of every page. */
export function PitchUpAd() {
  const t = useT()

  return (
    <aside aria-label="PitchUp" className="mt-12 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <PitchUpLogo />
        <div className="min-w-0 flex-1">
          <p className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Pitch<span className="text-blue-600">Up</span>
          </p>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            {t("გინდა ისწავლო გაყიდვები? დაიწყე PitchUp-ზე.", "Want to learn how to sell? Start on PitchUp.")}
          </p>
          <p className="mt-2 text-slate-600">
            {t(
              "ივარჯიშე ზარზე, სანამ მნიშვნელოვანი ზარი დაგირეკავს.",
              "Practice the call before the call that matters."
            )}
          </p>
        </div>
        <a
          href={PITCHUP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-1 self-start rounded-lg bg-blue-600 px-6 py-3.5 font-semibold text-white transition-colors hover:bg-blue-700 sm:self-center"
        >
          {t("გადადი PitchUp-ზე", "Go to PitchUp")} ↗
        </a>
      </div>

      <figure className="mt-6">
        <video
          src="/pitchup/tutorial.mp4"
          poster="/pitchup/tutorial-poster.jpg"
          width={1920}
          height={1080}
          autoPlay
          muted
          loop
          playsInline
          controls
          preload="metadata"
          className="aspect-video h-auto w-full rounded-xl bg-black"
          aria-label={t(
            "PitchUp Live 20 წამში: გადმოწერე, დააყენე და ზარის დროს ხედავ შემდეგ ფრაზას.",
            "PitchUp Live in 20 seconds: download it, install it, and see the next line to say during a call."
          )}
        />
        <figcaption className="mt-2 text-sm text-slate-500">
          {t("ვიდეო-გაკვეთილი: PitchUp Live 20 წამში", "Tutorial: PitchUp Live in 20 seconds")}
        </figcaption>
      </figure>
    </aside>
  )
}
