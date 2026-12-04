import { LumenMark } from "@/components/brand/lumen-logo"
import { useT } from "@/lib/i18n"

export function FullScreenLoader({ label }: { label?: string }) {
  const t = useT()
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background">
      <LumenMark className="size-11 motion-safe:animate-pulse" />
      <p className="text-sm text-muted-foreground" role="status">
        {label ?? t("LUMEN იტვირთება…", "Loading LUMEN…")}
      </p>
    </div>
  )
}
