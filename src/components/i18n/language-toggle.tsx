import { Languages } from "lucide-react"

import { switchLanguage, useLang, type Lang } from "@/lib/i18n"
import { cn } from "@/lib/utils"

// Labels are written in the current language, so Georgian mode stays fully Georgian.
const OPTIONS: { value: Lang; short: Record<Lang, string>; label: Record<Lang, string> }[] = [
  { value: "ka", short: { ka: "ქარ", en: "GEO" }, label: { ka: "ქართული", en: "Georgian" } },
  { value: "en", short: { ka: "ინგ", en: "ENG" }, label: { ka: "ინგლისური", en: "English" } },
]

/** Georgian / English switch with a sliding thumb; the page reveals from where you click. */
export function LanguageToggle({ className }: { className?: string }) {
  const lang = useLang()

  const choose = (value: Lang, event: React.MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    switchLanguage(value, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
  }

  return (
    <div
      role="radiogroup"
      aria-label={lang === "en" ? "Language" : "ენა"}
      className={cn(
        "group/lang relative inline-flex h-8 shrink-0 items-center rounded-full border bg-card p-0.5 shadow-sm",
        className
      )}
    >
      <Languages
        className="mx-1.5 size-3.5 text-muted-foreground transition-transform duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover/lang:rotate-[-12deg] group-hover/lang:text-lumen-strong"
        aria-hidden="true"
      />
      <div className="relative grid grid-cols-2">
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-0 left-0 w-1/2 rounded-full bg-primary shadow-[0_4px_14px_-4px_var(--lumen)] transition-transform duration-500 ease-[cubic-bezier(0.68,-0.35,0.27,1.35)]",
            lang === "en" && "translate-x-full"
          )}
        >
          <span className="absolute inset-x-2 top-0.5 h-px rounded-full bg-lumen/70" />
        </span>
        {OPTIONS.map((option) => {
          const active = option.value === lang
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={option.label[lang]}
              title={option.label[lang]}
              onClick={(event) => choose(option.value, event)}
              className={cn(
                "relative z-10 h-7 w-11 rounded-full text-[0.7rem] font-bold tracking-wider transition-[color,transform] duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-90",
                active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <span
                key={active ? "on" : "off"}
                className={cn("inline-block", active && "motion-safe:animate-[lang-pop_500ms_cubic-bezier(0.34,1.56,0.64,1)]")}
              >
                {option.short[lang]}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
