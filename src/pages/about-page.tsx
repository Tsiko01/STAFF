import { ArrowRight, Building2, MessagesSquare, ShieldCheck, Wallet } from "lucide-react"
import { Link } from "react-router"

import { iconFor } from "@/components/common/icon-map"
import { RichText } from "@/components/common/rich-text"
import { EmptyState, ErrorState } from "@/components/common/states"
import { UserAvatar } from "@/components/layout/user-avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useCompanyInfo } from "@/lib/data"
import { firstName } from "@/lib/format"
import { tr, useLang, useT } from "@/lib/i18n"
import { localizeCompanyInfo } from "@/lib/localize"
import { useAuth } from "@/providers/auth-provider"
import type { CompanyInfo } from "@/types/database"

function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return tr("დილა მშვიდობისა", "Good morning")
  if (hour < 18) return tr("გამარჯობა", "Good afternoon")
  return tr("საღამო მშვიდობისა", "Good evening")
}

function WelcomeHero() {
  const { profile, isAdmin, isIntern } = useAuth()
  const name = firstName(profile?.full_name)
  const t = useT()

  return (
    <section className="relative overflow-hidden rounded-3xl border bg-card px-6 py-8 shadow-[0_1px_2px_oklch(0.2_0.02_262/4%)] sm:px-10 sm:py-12">
      <div className="lumen-glow absolute inset-0" aria-hidden="true" />
      <div className="lumen-dots absolute inset-y-0 right-0 w-1/2 opacity-50 [mask-image:linear-gradient(to_left,black,transparent)]" aria-hidden="true" />

      <div className="relative flex flex-col gap-8">
        <div className="max-w-2xl">
          <div className="mb-6 flex items-center gap-3">
            <UserAvatar profile={profile} className="size-10" />
            <div className="leading-tight">
              <p className="text-sm font-semibold">
                {greeting()}
                {name ? `, ${name}` : ""}
              </p>
              <p className="text-xs text-muted-foreground">
                {isAdmin
                  ? t("ადმინისტრატორი", "Administrator")
                  : isIntern
                    ? t("სტაჟიორი", "Intern")
                    : t("LUMEN-ის გუნდი", "LUMEN team")}
              </p>
            </div>
          </div>
          <h1 className="font-display text-5xl leading-[0.98] tracking-tight sm:text-6xl">
            {t(
              <>
                მოგესალმებით{" "}
                <span className="whitespace-nowrap">
                  <span className="text-lumen-strong italic">LUMEN</span>-ში
                </span>
              </>,
              <>
                Welcome to <span className="text-lumen-strong italic">LUMEN</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t(
              "ყველაფერი, რაც LUMEN-ის წარსადგენად და პოტენციურ კლიენტებთან დასაკავშირებლად გჭირდებათ — ერთ სივრცეში.",
              "Everything you need to present LUMEN and reach potential clients — in one place."
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin ? (
            <Button asChild size="lg" className="h-10 rounded-xl px-4">
              <Link to="/admin">
                <ShieldCheck data-icon="inline-start" />
                {t("ადმინ-პანელში შესვლა", "Open admin panel")}
              </Link>
            </Button>
          ) : null}
          <Button asChild size="lg" variant="outline" className="h-10 rounded-xl bg-card px-4">
            <Link to="/messages">
              <MessagesSquare data-icon="inline-start" />
              {t("შეტყობინებები კლიენტებისთვის", "Client messages")}
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="h-10 rounded-xl bg-card px-4">
            <Link to="/pricing">
              <Wallet data-icon="inline-start" />
              {t("ფასები", "Pricing")}
            </Link>
          </Button>
        </div>
      </div>
    </section>
  )
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-4 text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
      {children}
    </p>
  )
}

function CompanySkeleton() {
  const t = useT()
  return (
    <div className="space-y-10" aria-label={t("კომპანიის ინფორმაცია იტვირთება", "Loading company information")}>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-52 rounded-2xl" />
        <Skeleton className="h-52 rounded-2xl" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
        <Skeleton className="h-36 rounded-2xl" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    </div>
  )
}

function CompanyContent({ items }: { items: CompanyInfo[] }) {
  const about = items.filter((i) => i.section === "about")
  const mission = items.filter((i) => i.section === "mission")
  const values = items.filter((i) => i.section === "value")
  const services = items.filter((i) => i.section === "service")
  const t = useT()

  return (
    <div className="space-y-14">
      {about.length || mission.length ? (
        <section className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          {about.map((item) => (
            <article key={item.id} className="rounded-2xl border bg-card p-6 sm:p-8">
              <SectionLabel>{t("ჩვენ შესახებ", "About us")}</SectionLabel>
              <h2 className="font-display text-3xl tracking-tight">{item.title}</h2>
              <RichText content={item.content} className="mt-4 text-[0.95rem]" />
            </article>
          ))}
          {mission.map((item) => (
            <article
              key={item.id}
              className="relative overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8"
            >
              <div
                className="absolute -top-16 -right-16 size-56 rounded-full bg-lumen/25 blur-3xl"
                aria-hidden="true"
              />
              <p className="relative mb-4 text-xs font-semibold tracking-[0.18em] text-lumen uppercase">
                {t("მისია", "Mission")}
              </p>
              <h2 className="relative font-display text-3xl tracking-tight">{item.title}</h2>
              <RichText
                content={item.content}
                className="relative mt-4 text-[0.95rem] text-primary-foreground/75"
              />
            </article>
          ))}
        </section>
      ) : null}

      {values.length ? (
        <section>
          <SectionLabel>{t("ჩვენი ფასეულობები", "Our values")}</SectionLabel>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {values.map((item) => {
              const Icon = iconFor(item.icon)
              return (
                <article key={item.id} className="rounded-2xl border bg-card p-6">
                  <span className="mb-4 flex size-10 items-center justify-center rounded-xl bg-lumen-soft text-lumen-strong ring-1 ring-lumen/30">
                    <Icon className="size-[18px]" />
                  </span>
                  <h3 className="font-semibold">{item.title}</h3>
                  <RichText content={item.content} className="mt-1.5" />
                </article>
              )
            })}
          </div>
        </section>
      ) : null}

      {services.length ? (
        <section>
          <SectionLabel>{t("ჩვენი სერვისები", "Our services")}</SectionLabel>
          <div className="grid gap-6 md:grid-cols-2">
            {services.map((item, index) => {
              const Icon = iconFor(item.icon)
              return (
                <article
                  key={item.id}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-6 sm:p-8"
                >
                  <div className="mb-6 flex items-start justify-between">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-lumen shadow-sm">
                      <Icon className="size-5" />
                    </span>
                    <span className="font-display text-4xl text-border" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="font-display text-[1.75rem] leading-tight tracking-tight">
                    {item.title}
                  </h3>
                  <RichText content={item.content} className="mt-3" />
                </article>
              )
            })}
          </div>
        </section>
      ) : null}
    </div>
  )
}

export function AboutPage() {
  const { isAdmin } = useAuth()
  const { data, isPending, error, refetch } = useCompanyInfo()
  const lang = useLang()
  const t = useT()

  return (
    <div className="space-y-12">
      <WelcomeHero />

      {isPending ? (
        <CompanySkeleton />
      ) : error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={t("კომპანიის ინფორმაცია მალე დაემატება", "Company information is coming soon")}
          description={t(
            "ინფორმაცია LUMEN-ის, ჩვენი მისიისა და სერვისების შესახებ აქ გამოჩნდება, როგორც კი ადმინისტრატორი დაამატებს.",
            "Information about LUMEN, our mission and our services will appear here as soon as an administrator adds it."
          )}
          action={
            isAdmin ? (
              <Button asChild variant="outline">
                <Link to="/admin/company">
                  {t("კომპანიის ინფორმაციის დამატება", "Add company information")}
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <CompanyContent items={data.map((item) => localizeCompanyInfo(item, lang))} />
      )}
    </div>
  )
}
