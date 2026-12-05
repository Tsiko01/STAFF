import { useId } from "react"

import { cn } from "@/lib/utils"

/** The LUMEN mark: a point of light on an ink tile. */
export function LumenMark({ className }: { className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "")
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-core`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#F0F9FF" />
          <stop offset="45%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </radialGradient>
        <radialGradient id={`${id}-halo`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#1D2232" />
      <circle cx="16" cy="16" r="12" fill={`url(#${id}-halo)`} />
      <circle cx="16" cy="16" r="9" fill="none" stroke="#38BDF8" strokeOpacity="0.28" strokeWidth="0.75" />
      <circle cx="16" cy="16" r="5" fill={`url(#${id}-core)`} />
    </svg>
  )
}

export function LumenLogo({
  className,
  subtitle,
}: {
  className?: string
  subtitle?: string
}) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <LumenMark />
      <div className="grid leading-none">
        <span className="text-[0.95rem] font-semibold tracking-[0.28em] text-foreground">LUMEN</span>
        {subtitle ? (
          <span className="mt-1 text-[0.68rem] font-medium tracking-wide text-muted-foreground">
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  )
}
