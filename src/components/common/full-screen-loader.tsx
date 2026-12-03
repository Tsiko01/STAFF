import { LumenMark } from "@/components/brand/lumen-logo"

export function FullScreenLoader({ label = "Loading LUMEN…" }: { label?: string }) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background">
      <LumenMark className="size-11 motion-safe:animate-pulse" />
      <p className="text-sm text-muted-foreground" role="status">
        {label}
      </p>
    </div>
  )
}
