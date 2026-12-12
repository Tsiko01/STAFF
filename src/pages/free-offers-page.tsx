import { useState } from "react"
import { Check, ChevronDown, Gift, Info, Lightbulb } from "lucide-react"

import { PageHeader } from "@/components/common/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { FREE_OFFERS, type FreeOffer } from "@/lib/free-offers"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

function OfferCard({ offer, index }: { offer: FreeOffer; index: number }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const Icon = offer.icon
  const detailsId = `offer-details-${offer.id}`

  return (
    <article aria-labelledby={`offer-title-${offer.id}`} className="flex flex-col rounded-2xl border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-lumen-soft text-lumen-strong ring-1 ring-lumen/30">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <Badge variant="outline" className="gap-1 border-emerald-600/30 bg-emerald-50 text-emerald-800">
          <Gift aria-hidden="true" />
          {t("უფასო ბონუსი", "Free bonus")}
        </Badge>
      </div>

      <p className="mt-4 text-xs font-medium text-muted-foreground tabular-nums">
        {t("ბონუსი", "Bonus")} {index + 1}/{FREE_OFFERS.length}
      </p>
      <h2 id={`offer-title-${offer.id}`} className="mt-0.5 text-base font-semibold leading-snug">
        {t(...offer.title)}
      </h2>
      <p className="mt-1.5 text-sm text-muted-foreground">{t(...offer.summary)}</p>

      <Collapsible open={open} onOpenChange={setOpen} className="mt-4">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm" className="-ml-2 gap-1.5 text-lumen-strong" aria-controls={detailsId}>
            {open ? t("დახურვა", "Hide details") : t("დეტალურად", "Show details")}
            <ChevronDown
              aria-hidden="true"
              className={cn("transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")}
            />
          </Button>
        </CollapsibleTrigger>
        {/* data-no-reveal: the panel animates itself; the scroll-reveal layer would otherwise hide new list items. */}
        <CollapsibleContent id={detailsId} data-no-reveal>
          <div className="mt-2 space-y-3 border-t pt-4 text-sm leading-relaxed">
            <p>{t(...offer.intro)}</p>
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t(...offer.pointsLabel)}</p>
              <ul className="mt-1.5 space-y-1.5">
                {offer.points.map((point) => (
                  <li key={point[0]} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>{t(...point)}</span>
                  </li>
                ))}
              </ul>
            </div>
            {offer.note ? (
              <p className="rounded-lg bg-secondary/70 px-3 py-2 text-[0.8rem]">
                <span className="font-semibold">{t(...offer.note.label)}:</span> {t(...offer.note.text)}
              </p>
            ) : null}
            <p className="flex gap-2 text-[0.8rem] text-muted-foreground">
              <Lightbulb className="mt-0.5 size-4 shrink-0 text-lumen-strong" aria-hidden="true" />
              <span>
                <span className="font-semibold text-foreground">{t("კლიენტის სარგებელი", "Why it helps the client")}:</span>{" "}
                {t(...offer.benefit)}
              </span>
            </p>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </article>
  )
}

/** Informational only: browse the bonuses and expand their details. */
export function FreeOffersPage() {
  const t = useT()

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("გაყიდვების დახმარება", "Sales support")}
        title={t("უფასო შეთავაზებები", "Free offers")}
        description={t(
          "დამატებითი ფუნქციები და სერვისები, რომლებიც LUMEN-ის ვებსაიტის შეძენისას კლიენტს საჩუქრად შეგიძლიათ შესთავაზოთ.",
          "Extra features and services you can offer a client as a gift when they buy a LUMEN website."
        )}
      />

      <div role="note" className="flex gap-3 rounded-2xl border border-lumen/50 bg-lumen-soft p-4 sm:p-5">
        <Info className="mt-0.5 size-5 shrink-0 text-lumen-strong" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">
            {t(
              "თითოეულ მომხმარებელს შეგიძლიათ უფასოდ შესთავაზოთ ჩამოთვლილი 9 ბონუსიდან მხოლოდ ერთი.",
              "You can offer each client only one of the 9 bonuses below for free."
            )}
          </p>
          <p className="text-sm text-muted-foreground">
            {t(
              "აირჩიეთ ის ბონუსი, რომელიც ყველაზე მეტად დააინტერესებს მომხმარებელს.",
              "Choose the bonus that will interest the client the most."
            )}
          </p>
        </div>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        {FREE_OFFERS.map((offer, i) => (
          <OfferCard key={offer.id} offer={offer} index={i} />
        ))}
      </div>
    </div>
  )
}
