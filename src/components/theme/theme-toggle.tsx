import { Moon, Sun } from "lucide-react"

import { useLang } from "@/lib/i18n"
import { setTheme, useTheme } from "@/lib/theme"
import { cn } from "@/lib/utils"

/** Sun / moon button that switches between the light and dark themes. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme()
  const lang = useLang()
  const dark = theme === "dark"
  const label = dark
    ? lang === "en" ? "Switch to light mode" : "ნათელ რეჟიმზე გადართვა"
    : lang === "en" ? "Switch to dark mode" : "მუქ რეჟიმზე გადართვა"

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex size-8 shrink-0 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-90",
        className
      )}
    >
      <Sun
        className={cn(
          "absolute size-4 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none",
          dark ? "scale-0 -rotate-90 opacity-0" : "scale-100 rotate-0 opacity-100"
        )}
        aria-hidden="true"
      />
      <Moon
        className={cn(
          "absolute size-4 transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none",
          dark ? "scale-100 rotate-0 opacity-100" : "scale-0 rotate-90 opacity-0"
        )}
        aria-hidden="true"
      />
    </button>
  )
}
