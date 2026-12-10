import { toast } from "sonner"

import { AdminCard, ListSkeletonRows } from "@/components/admin/admin-ui"
import { ErrorState } from "@/components/common/states"
import { PITCHUP_AD_ID, PitchUpLogo } from "@/components/promo/pitchup-ad"
import { Switch } from "@/components/ui/switch"
import { useSetAdEnabled, useSiteAds } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { useT, type Text } from "@/lib/i18n"

const ADS: { id: string; name: string; description: Text }[] = [
  {
    id: PITCHUP_AD_ID,
    name: "PitchUp",
    description: [
      "ბარათი ვიდეო-გაკვეთილით ყველა გვერდის ბოლოში და pop-up, რომელიც ჩნდება 15 წამში, როცა ადამიანი საიტზე პირველად შემოდის.",
      "A card with a tutorial video at the bottom of every page, and a pop-up 15 seconds after someone opens the site for the first time.",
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
        <div className="p-5 sm:p-6">
          <ErrorState
            error={ads.error}
            title={t(
              "რეკლამების პარამეტრები ვერ ჩაიტვირთა. გაუშვით supabase/migrations/20261211000000_site_ads.sql Supabase-ის SQL Editor-ში.",
              "Couldn't load ad settings. Run supabase/migrations/20261211000000_site_ads.sql in the Supabase SQL Editor."
            )}
            onRetry={() => void ads.refetch()}
          />
        </div>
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
    </AdminCard>
  )
}
