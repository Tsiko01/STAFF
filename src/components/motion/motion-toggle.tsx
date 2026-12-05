import { Sparkles } from "lucide-react"

import { MOTION_ENABLED, prefersReducedMotion, setMotionPreview } from "@/lib/motion"
import { cn } from "@/lib/utils"

/** Local-development switch to compare the motion redesign with the live look. */
export function MotionToggle() {
  const reduced = MOTION_ENABLED && prefersReducedMotion()
  return (
    <button
      type="button"
      onClick={() => setMotionPreview(!MOTION_ENABLED)}
      className={cn(
        "fixed bottom-4 left-1/2 z-[90] flex -translate-x-1/2 whitespace-nowrap items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md transition-colors",
        MOTION_ENABLED
          ? "border-sky-400/50 bg-[#1D2232]/90 text-sky-100 hover:bg-[#1D2232]"
          : "border-border bg-card/90 text-muted-foreground hover:text-foreground"
      )}
      title={
        reduced
          ? "Your system has 'reduce motion' turned on, so only the redesign (no movement) is shown. Turn on animation effects in Windows Settings → Accessibility → Visual effects."
          : "Only visible on localhost. Click to compare with the current live design."
      }
    >
      <Sparkles className={cn("size-3.5", MOTION_ENABLED && "text-sky-300")} />
      {MOTION_ENABLED ? (reduced ? "Motion preview: ON (reduced motion)" : "Motion preview: ON") : "Motion preview: OFF"}
      <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[0.6rem] font-medium tracking-wide uppercase opacity-80">
        localhost
      </span>
    </button>
  )
}
