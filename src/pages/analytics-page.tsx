import { ChartNoAxesCombined, Handshake, Send, Target, TrendingUp, Users } from "lucide-react"

const UPCOMING = [
  { icon: Send, label: "Clients contacted" },
  { icon: Handshake, label: "Clients brought to LUMEN" },
  { icon: Target, label: "Successful conversions" },
  { icon: TrendingUp, label: "Monthly performance" },
  { icon: Users, label: "Team activity" },
]

export function AnalyticsPage() {
  return (
    <div className="flex min-h-[calc(100svh-12rem)] items-center justify-center">
      <section className="relative w-full max-w-2xl overflow-hidden rounded-3xl border bg-card px-6 py-14 text-center sm:px-14 sm:py-20">
        <div className="lumen-glow absolute inset-0" aria-hidden="true" />
        <div className="lumen-dots absolute inset-0 opacity-40 [mask-image:radial-gradient(closest-side,black,transparent)]" aria-hidden="true" />

        <div className="relative">
          <div className="relative mx-auto mb-8 flex size-24 items-center justify-center">
            <span className="absolute inset-0 rounded-[1.75rem] bg-lumen/20 blur-xl" aria-hidden="true" />
            <span className="relative flex size-24 items-center justify-center rounded-[1.75rem] bg-primary text-lumen shadow-lg">
              <ChartNoAxesCombined className="size-10" strokeWidth={1.75} />
            </span>
          </div>

          <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
            Analytics
          </p>
          <h1 className="mt-3 font-display text-5xl tracking-tight sm:text-6xl">Coming Soon</h1>
          <p className="mx-auto mt-4 max-w-md text-[0.95rem] leading-relaxed text-muted-foreground">
            We are currently developing this section. Soon, you will be able to track your
            performance, client acquisition, and activity directly from your dashboard.
          </p>

          <ul className="mt-10 flex flex-wrap justify-center gap-2" aria-label="Planned features">
            {UPCOMING.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-1.5 rounded-full border bg-background/80 px-3 py-1.5 text-xs font-medium text-muted-foreground"
              >
                <Icon className="size-3.5" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
