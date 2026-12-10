import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { CopyButton } from "@/components/common/copy-button"
import { PITCHUP_AD_ID, PitchUpLogo } from "@/components/promo/pitchup-ad"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useSetAdEnabled, useSiteAds } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { useT, type Text } from "@/lib/i18n"
import SITE_ADS_SQL from "../../../supabase/migrations/20261211000000_site_ads.sql?raw"

const ADS: { id: string; name: string; description: Text }[] = [
  {
    id: PITCHUP_AD_ID,
    name: "PitchUp",
    description: [
      "ბარათი ვიდეოთი ყველა გვერდის ბოლოში და pop-up, რომელიც ჩნდება 15 წამში, როცა ადამიანი საიტზე პირველად შემოდის.",
      "A card with a video at the bottom of every page, and a pop-up 15 seconds after someone opens the site for the first time.",
    ],
  },
]

export function AdminAdsPage() {
  const t = useT()
  const ads = useSiteAds()
  const setEnabled = useSetAdEnabled()

  return (
    <AdminCard
      title={t("რეკლამები", "Ads")}
      description={t(
        "ჩართეთ ან გამორთეთ რეკლამები. ცვლილება ყველასთვის მაშინვე ჩანს.",
        "Turn ads on or off. The change applies to everyone right away."
      )}
    >
      {ads.isPending ? (
        <ListSkeletonRows />
      ) : ads.isError ? (
        <SupabaseSetupGuide open onDone={() => void ads.refetch()} checking={ads.isFetching} />
      ) : (
        <ul className="divide-y">
          {ADS.map((ad) => {
            const row = ads.data.find((r) => r.id === ad.id)
            const on = row?.enabled ?? true
            const switchId = `ad-${ad.id}`
            return (
              <li key={ad.id} className="flex items-center gap-4 px-5 py-4 sm:px-6">
                <PitchUpLogo className="size-12 sm:size-12" />
                <div className="min-w-0 flex-1">
                  <label htmlFor={switchId} className="font-medium">
                    {ad.name}
                  </label>
                  <p className="text-sm text-muted-foreground">{t(...ad.description)}</p>
                  {row ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("ბოლო ცვლილება", "Last changed")}: {formatDate(row.updated_at, { withTime: true })}
                    </p>
                  ) : null}
                </div>
                <span className="hidden text-sm text-muted-foreground sm:inline">
                  {on ? t("ჩართულია", "On") : t("გამორთულია", "Off")}
                </span>
                <Switch
                  id={switchId}
                  checked={on}
                  disabled={!row || setEnabled.isPending}
                  onCheckedChange={(enabled) =>
                    setEnabled.mutate(
                      { id: ad.id, enabled },
                      {
                        onSuccess: () =>
                          toast.success(
                            enabled
                              ? t(`${ad.name}-ის რეკლამა ჩართულია`, `${ad.name} ad turned on`)
                              : t(`${ad.name}-ის რეკლამა გამორთულია`, `${ad.name} ad turned off`)
                          ),
                        onError: (error) => toast.error(errorMessage(error)),
                      }
                    )
                  }
                />
              </li>
            )
          })}
        </ul>
      )}
      {ads.isSuccess ? <SupabaseSetupGuide /> : null}
    </AdminCard>
  )
}

/** Link straight to the SQL Editor of the Supabase project this site is connected to. */
function sqlEditorUrl() {
  const url = import.meta.env.VITE_SUPABASE_URL
  const ref = url ? /^https:\/\/([a-z0-9]+)\.supabase\.co/i.exec(url)?.[1] : undefined
  return ref ? `https://supabase.com/dashboard/project/${ref}/sql/new` : "https://supabase.com/dashboard/projects"
}

/**
 * Step-by-step instructions for the site owner: the ad switch needs one table in Supabase.
 * Open (with a "Done" button) when that table is missing; otherwise folded away at the bottom.
 */
function SupabaseSetupGuide({ open = false, onDone, checking = false }: { open?: boolean; onDone?: () => void; checking?: boolean }) {
  const t = useT()
  const steps: Text[] = [
    [
      "გახსენით Supabase (ღილაკი ქვემოთ) და შედით იმ ანგარიშით, რომლითაც ეს საიტი შექმენით. გაიხსნება ამ საიტის პროექტის SQL Editor.",
      "Open Supabase (button below) and sign in with the account you used to make this site. It opens the SQL Editor of this site's project.",
    ],
    ["დააჭირეთ „SQL-ის კოპირება“.", 'Click "Copy SQL".'],
    [
      "SQL Editor-ში ჩასვით (Ctrl+V) და დააჭირეთ Run-ს (ან Ctrl+Enter). უნდა გამოჩნდეს „Success. No rows returned“.",
      'Paste it into the SQL Editor (Ctrl+V) and click Run (or Ctrl+Enter). It should say "Success. No rows returned".',
    ],
    [
      "დაბრუნდით აქ და დააჭირეთ „მზადაა, შემოწმება“. გამოჩნდება PitchUp-ის რეკლამის ჩამრთველი.",
      'Come back here and click "Done, check again". The PitchUp ad switch appears.',
    ],
  ]

  return (
    <details open={open} className={open ? "p-5 sm:p-6" : "border-t px-5 py-4 sm:px-6"}>
      <summary className="cursor-pointer font-medium">
        {open
          ? t("საჭიროა ერთი ნაბიჯი Supabase-ში", "One step needed in Supabase")
          : t("ინსტრუქცია: რეკლამების დაყენება Supabase-ში", "Instructions: setting up ads in Supabase")}
      </summary>
      <div className="mt-3 space-y-4 text-sm">
        <p className="text-muted-foreground">
          {t(
            "რეკლამების ჩამრთველს მონაცემთა ბაზაში ერთი ცხრილი სჭირდება (site_ads). ეს ერთხელ კეთდება, დაახლოებით 2 წუთში. სანამ ამას არ გააკეთებთ, PitchUp-ის რეკლამა ყველასთვის ჩართულია.",
            "The ad switch needs one table in the database (site_ads). You do this once, in about 2 minutes. Until then, the PitchUp ad stays on for everyone."
          )}
        </p>
        <ol className="list-decimal space-y-2 pl-5">
          {steps.map((step, i) => (
            <li key={i}>{t(...step)}</li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={sqlEditorUrl()} target="_blank" rel="noopener noreferrer">
              {t("Supabase-ის გახსნა", "Open Supabase")} ↗
            </a>
          </Button>
          <CopyButton
            text={SITE_ADS_SQL}
            label={t("SQL-ის კოპირება", "Copy SQL")}
            successMessage={t("SQL დაკოპირდა. ჩასვით Supabase-ში.", "SQL copied. Paste it into Supabase.")}
          />
          {onDone ? (
            <Button size="sm" variant="secondary" onClick={onDone} disabled={checking}>
              {checking ? t("მოწმდება…", "Checking…") : t("მზადაა, შემოწმება", "Done, check again")}
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          {t(
            "უსაფრთხოა მეორედ გაშვებაც: არაფერი წაიშლება. თუ შეცდომას ხედავთ, შეამოწმეთ, რომ სწორი პროექტი გაქვთ გახსნილი (მისამართი უნდა ემთხვეოდეს VITE_SUPABASE_URL-ს).",
            "It's safe to run more than once: nothing gets deleted. If you see an error, check that the right project is open (its address must match VITE_SUPABASE_URL)."
          )}
        </p>
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">{t("SQL-ის ნახვა", "Show the SQL")}</summary>
          <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-secondary p-3 text-xs">{SITE_ADS_SQL}</pre>
        </details>
      </div>
    </details>
  )
}
