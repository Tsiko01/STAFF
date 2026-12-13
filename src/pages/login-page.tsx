import { useEffect, useState } from "react"
import { Loader2, LockKeyhole, MessagesSquare, Sparkles, Wallet } from "lucide-react"
import { Navigate, useLocation } from "react-router"
import { toast } from "sonner"

import { LumenLogo } from "@/components/brand/lumen-logo"
import { FullScreenLoader } from "@/components/common/full-screen-loader"
import { LanguageToggle } from "@/components/i18n/language-toggle"
import { ThemeToggle } from "@/components/theme/theme-toggle"
import { LightField } from "@/components/motion/light-field"
import { Button } from "@/components/ui/button"
import { errorMessage } from "@/lib/format"
import { MOTION_ENABLED } from "@/lib/motion"
import { useT, type Text } from "@/lib/i18n"
import { rememberReturnTo } from "@/lib/session"
import { isSupabaseConfigured } from "@/lib/supabase"
import { consumeSessionExpiredNotice, useAuth } from "@/providers/auth-provider"

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden="true">
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24Z" />
      <path fill="#FBBC05" d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.27a12 12 0 0 0 0 10.78l4.01-3.1Z" />
      <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.98 11.98 0 0 0 1.27 6.61l4.01 3.1C6.22 6.88 8.87 4.77 12 4.77Z" />
    </svg>
  )
}

const CURRENT_YEAR = new Date().getFullYear()

const HIGHLIGHTS: { icon: typeof Sparkles; title: Text; text: Text }[] = [
  {
    icon: Sparkles,
    title: ["მთავარი ინფორმაცია კომპანიის შესახებ", "The essentials about the company"],
    text: ["ვინ ვართ, რას ვთავაზობთ და როგორ ვსაუბრობთ ამაზე.", "Who we are, what we offer and how we talk about it."],
  },
  {
    icon: MessagesSquare,
    title: ["მზა შეტყობინებები", "Ready-made messages"],
    text: [
      "გამოცდილი შეტყობინებები კლიენტებისთვის — კოპირება ერთი დაჭერით.",
      "Proven messages for clients — copy them with one click.",
    ],
  },
  {
    icon: Wallet,
    title: ["ფასები და გადახდები", "Pricing & payments"],
    text: ["ყოველთვის განახლებული პაკეტები და გადახდის პირობები.", "Always up-to-date packages and payment terms."],
  },
]

export function LoginPage() {
  const location = useLocation()
  const { session, initializing, signInWithGoogle } = useAuth()
  const t = useT()
  const [pending, setPending] = useState(false)

  useEffect(() => {
    consumeSessionExpiredNotice()
  }, [])

  if (initializing) return <FullScreenLoader />
  if (session) return <Navigate to="/" replace />

  const from = (location.state as { from?: string } | null)?.from

  const handleSignIn = async () => {
    setPending(true)
    try {
      if (from) rememberReturnTo(from)
      await signInWithGoogle()
      // The browser now redirects to Google.
    } catch (error) {
      setPending(false)
      toast.error(t("Google-ით შესვლის დაწყება ვერ მოხერხდა", "Couldn't start Google sign-in"), {
        description: errorMessage(error),
      })
    }
  }

  return (
    <div className="relative grid min-h-svh bg-background lg:grid-cols-[1.1fr_1fr]">
      <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
        <ThemeToggle />
        <LanguageToggle />
      </div>

      {/* Brand panel */}
      <aside
        data-reveal-root
        className="relative hidden overflow-hidden border-r bg-secondary/60 lg:flex lg:flex-col lg:justify-between lg:p-12"
      >
        <div className="lumen-dots absolute inset-0 opacity-60" aria-hidden="true" data-no-reveal data-parallax="0.15" />
        <div className="lumen-glow absolute inset-0" aria-hidden="true" data-no-reveal />
        {MOTION_ENABLED ? (
          <>
            <div className="lumen-aurora" aria-hidden="true" data-no-reveal>
              <span />
              <span />
              <span />
            </div>
            <LightField />
          </>
        ) : null}
        <LumenLogo subtitle={t("თანამშრომლების პლატფორმა", "Staff platform")} className="relative" />

        <div className="relative max-w-md space-y-8">
          <h2 className="font-display text-5xl leading-[1.02] tracking-tight">
            {t(
              <>
                ყველაფერი, რაც{" "}
                <span className="whitespace-nowrap">
                  <em className="text-lumen-strong">LUMEN</em>-ის
                </span>{" "}
                წარსადგენად გჭირდებათ.
              </>,
              <>
                Everything you need to present <em className="text-lumen-strong">LUMEN</em>.
              </>
            )}
          </h2>
          <ul className="space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
              <li key={title[1]} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-card text-lumen-strong shadow-sm ring-1 ring-border">
                  <Icon className="size-[18px]" />
                </span>
                <div>
                  <p className="text-sm font-semibold">{t(...title)}</p>
                  <p className="text-sm text-muted-foreground">{t(...text)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-muted-foreground">
          © {CURRENT_YEAR} LUMEN · {t("მხოლოდ შიდა გამოყენებისთვის", "For internal use only")}
        </p>
      </aside>

      {/* Sign-in */}
      <main data-reveal-root className="relative flex flex-col items-center justify-center overflow-hidden px-6 py-12">
        {MOTION_ENABLED ? (
          <div className="lumen-aurora opacity-40 lg:opacity-25" aria-hidden="true" data-no-reveal>
            <span />
            <span />
            <span />
          </div>
        ) : null}
        <div
          className={MOTION_ENABLED ? "lumen-signin-card w-full max-w-md" : "w-full max-w-sm"}
          data-tilt={MOTION_ENABLED || undefined}
        >
          <LumenLogo subtitle={t("თანამშრომლების პლატფორმა", "Staff platform")} className="mb-12 lg:hidden" />

          <p className="text-xs font-semibold tracking-[0.18em] text-lumen-strong uppercase">
            {t("გუნდის შესვლა", "Team sign-in")}
          </p>
          <h1 className="mt-2 font-display text-4xl tracking-tight">
            {t(
              <>
                მოგესალმებით <span className="whitespace-nowrap">LUMEN-ში</span>
              </>,
              <>
                Welcome to <span className="whitespace-nowrap">LUMEN</span>
              </>
            )}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {t(
              "შედით ან შექმენით ანგარიში Google-ით. ამ მოწყობილობაზე სისტემაში დარჩებით, ხოლო ანგარიშის დადასტურებას ყოველ 30 დღეში ერთხელ გთხოვთ.",
              "Sign in or create an account with Google. You'll stay signed in on this device, and we'll ask you to confirm your account once every 30 days."
            )}
          </p>

          <Button
            size="lg"
            variant="outline"
            className="mt-8 h-11 w-full gap-3 rounded-xl bg-card text-[0.9rem] font-semibold shadow-sm"
            onClick={handleSignIn}
            disabled={pending || !isSupabaseConfigured}
          >
            {pending ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
            {pending
              ? t("გადამისამართება Google-ზე…", "Redirecting to Google…")
              : t("გაგრძელება Google-ით", "Continue with Google")}
          </Button>

          {!isSupabaseConfigured ? (
            <p className="mt-4 rounded-xl border border-destructive/20 bg-destructive/5 p-3 text-xs leading-relaxed text-destructive">
              {t(
                <>
                  Supabase არ არის დაკავშირებული. დაამატეთ <code>VITE_SUPABASE_URL</code> და{" "}
                  <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> ფაილში <code>.env</code> და გადატვირთეთ
                  სერვერი.
                </>,
                <>
                  Supabase isn't connected. Add <code>VITE_SUPABASE_URL</code> and{" "}
                  <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to your <code>.env</code> file and restart the
                  server.
                </>
              )}
            </p>
          ) : null}

          <div className="mt-10 flex gap-3 rounded-xl border bg-card p-4">
            <LockKeyhole className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {t(
                "ეს პლატფორმა მხოლოდ LUMEN-ის გუნდის წევრებისთვისაა. ახალი ანგარიში წვდომას ადმინისტრატორის დადასტურების შემდეგ იღებს.",
                "This platform is only for LUMEN team members. New accounts get access after an administrator approves them."
              )}
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}
