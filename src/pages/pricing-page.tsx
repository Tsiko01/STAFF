import { ArrowRight, Check, CreditCard, FileText, Languages, LayoutGrid, Package, PlusCircle, Rows3 } from "lucide-react"
import { Link } from "react-router"

import { PageHeader, SectionHeading } from "@/components/common/page-header"
import { RichText } from "@/components/common/rich-text"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { usePackages, usePaymentOptions } from "@/lib/data"
import { formatPrice, priceParts } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"
import type { PaymentOption, PricingPackage } from "@/types/database"

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-3 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="text-foreground/90">{children}</div>
      </div>
    </div>
  )
}

function PriceTag({ amount, currency }: { amount: number; currency: string }) {
  const { symbol, value, symbolFirst } = priceParts(amount, currency)
  const sym = <span className="self-start pt-1.5 text-2xl font-medium text-muted-foreground">{symbol}</span>
  return (
    <span className="flex items-baseline gap-1" aria-label={formatPrice(amount, currency)}>
      {symbolFirst ? sym : null}
      <span className="font-display text-5xl leading-none tracking-tight tabular-nums">{value}</span>
      {symbolFirst ? null : sym}
    </span>
  )
}

function PricingCard({ pkg }: { pkg: PricingPackage }) {
  return (
    <article
      className={cn(
        "relative flex flex-col rounded-2xl border bg-card p-6",
        pkg.is_featured &&
          "border-lumen/60 shadow-[0_0_0_1px_var(--lumen),0_18px_40px_-24px_oklch(0.62_0.15_62/45%)]"
      )}
    >
      {pkg.is_featured ? (
        <Badge className="absolute -top-2.5 left-6 rounded-full bg-primary px-2.5 text-[0.68rem] font-semibold tracking-wide text-lumen uppercase">
          ყველაზე პოპულარული
        </Badge>
      ) : null}

      <h3 className="text-base font-semibold">{pkg.name}</h3>
      {pkg.description ? (
        <p className="mt-1 text-sm text-muted-foreground">{pkg.description}</p>
      ) : null}

      <div className="mt-5 flex items-baseline gap-2">
        <PriceTag amount={pkg.price} currency={pkg.currency} />
        {pkg.price_label ? (
          <span className="text-sm text-muted-foreground">{pkg.price_label}</span>
        ) : null}
      </div>

      {pkg.page_count || pkg.languages.length ? (
        <div className="mt-5 grid gap-3 rounded-xl bg-secondary/60 p-4">
          {pkg.page_count ? (
            <DetailRow icon={FileText} label="გვერდები">
              {pkg.page_count}
            </DetailRow>
          ) : null}
          {pkg.languages.length ? (
            <DetailRow icon={Languages} label="ენები">
              {pkg.languages.join(", ")}
            </DetailRow>
          ) : null}
        </div>
      ) : null}

      {pkg.features.length ? (
        <div className="mt-5">
          <p className="mb-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            შედის
          </p>
          <ul className="space-y-2">
            {pkg.features.map((feature, i) => (
              <li key={i} className="flex gap-2.5 text-sm">
                <Check className="mt-0.5 size-4 shrink-0 text-lumen-strong" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {pkg.additional_services.length ? (
        <div className="mt-5">
          <p className="mb-2.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            დამატებითი სერვისები
          </p>
          <ul className="space-y-2">
            {pkg.additional_services.map((service, i) => (
              <li key={i} className="flex gap-2.5 text-sm text-foreground/85">
                <PlusCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span>{service}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {pkg.payment_conditions || pkg.additional_notes ? (
        <div className="mt-auto space-y-3 pt-6">
          <div className="space-y-3 border-t pt-5">
            {pkg.payment_conditions ? (
              <DetailRow icon={CreditCard} label="გადახდის პირობები">
                <span className="whitespace-pre-line">{pkg.payment_conditions}</span>
              </DetailRow>
            ) : null}
            {pkg.additional_notes ? (
              <p className="text-xs leading-relaxed whitespace-pre-line text-muted-foreground">
                {pkg.additional_notes}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  )
}

function ComparisonTable({ packages }: { packages: PricingPackage[] }) {
  const rows: { label: string; render: (p: PricingPackage) => React.ReactNode }[] = [
    {
      label: "ფასი",
      render: (p) => (
        <span className="font-semibold tabular-nums">
          {formatPrice(p.price, p.currency)}
          {p.price_label ? (
            <span className="ml-1 font-normal text-muted-foreground">{p.price_label}</span>
          ) : null}
        </span>
      ),
    },
    { label: "გვერდები", render: (p) => p.page_count || "—" },
    { label: "ენები", render: (p) => p.languages.join(", ") || "—" },
    {
      label: "შედის",
      render: (p) =>
        p.features.length ? (
          <ul className="space-y-1">
            {p.features.map((f, i) => (
              <li key={i} className="flex gap-1.5">
                <Check className="mt-0.5 size-3.5 shrink-0 text-lumen-strong" />
                {f}
              </li>
            ))}
          </ul>
        ) : (
          "—"
        ),
    },
    { label: "დამატებითი სერვისები", render: (p) => p.additional_services.join(", ") || "—" },
    { label: "გადახდის პირობები", render: (p) => p.payment_conditions || "—" },
    { label: "შენიშვნები", render: (p) => p.additional_notes || "—" },
  ]

  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-secondary/60 hover:bg-secondary/60">
            <TableHead className="w-44 min-w-36 pl-5">პაკეტი</TableHead>
            {packages.map((p) => (
              <TableHead key={p.id} className="min-w-52 font-semibold text-foreground">
                {p.name}
                {p.is_featured ? (
                  <Badge variant="outline" className="ml-2 border-lumen/50 text-lumen-strong">
                    პოპულარული
                  </Badge>
                ) : null}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.label} className="hover:bg-transparent [&>td]:py-3 [&>td]:align-top">
              <TableCell className="pl-5 text-xs font-semibold text-muted-foreground">
                {row.label}
              </TableCell>
              {packages.map((p) => (
                <TableCell key={p.id} className="text-sm whitespace-normal">
                  {row.render(p)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function PaymentOptionsSection({
  options,
  isPending,
  error,
  onRetry,
}: {
  options: PaymentOption[] | undefined
  isPending: boolean
  error: unknown
  onRetry: () => void
}) {
  return (
    <section className="space-y-5">
      <SectionHeading
        title="გადახდის ვარიანტები და პრინციპები"
        description="როგორ უხდიან კლიენტები LUMEN-ს და რა წესებს ვიცავთ ყოველთვის."
      />
      {isPending ? (
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : !options?.length ? (
        <EmptyState
          icon={CreditCard}
          title="გადახდის ინფორმაცია ჯერ არ დამატებულა"
          description="ადმინისტრატორს შეუძლია გადახდის ვარიანტებისა და პრინციპების დამატება ადმინ-პანელიდან."
        />
      ) : (
        <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {options.map((option, index) => (
            <li key={option.id} className="flex gap-4 rounded-2xl border bg-card p-5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-lumen-soft text-sm font-semibold text-lumen-strong ring-1 ring-lumen/30 tabular-nums">
                {index + 1}
              </span>
              <div className="min-w-0">
                <h3 className="font-semibold">{option.title}</h3>
                {option.description ? (
                  <RichText content={option.description} className="mt-1" />
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export function PricingPage() {
  const { isAdmin } = useAuth()
  const packages = usePackages()
  const paymentOptions = usePaymentOptions()

  return (
    <div className="space-y-14">
      <PageHeader
        eyebrow="ფასები"
        title="ფასები და გადახდები"
        description="LUMEN-ის მიმდინარე პაკეტები და გადახდის პირობები. კლიენტს ფასი ყოველთვის ამ გვერდის მიხედვით უთხარით — გუნდი მას მუდმივად ანახლებს."
        actions={
          isAdmin ? (
            <Button asChild variant="outline">
              <Link to="/admin/pricing">
                ფასების მართვა
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          ) : null
        }
      />

      <section className="space-y-5">
        {packages.isPending ? (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-[30rem] rounded-2xl" />
            ))}
          </div>
        ) : packages.error ? (
          <ErrorState error={packages.error} onRetry={() => void packages.refetch()} />
        ) : packages.data.length === 0 ? (
          <EmptyState
            icon={Package}
            title="ფასების პაკეტები ჯერ არ არის"
            description="პაკეტები აქ გამოჩნდება, როგორც კი ადმინისტრატორი დაამატებს."
          />
        ) : (
          <Tabs defaultValue="cards" className="gap-5">
            <SectionHeading
              title="ვებსაიტის პაკეტები"
              description={`ხელმისაწვდომია ${packages.data.length} პაკეტი`}
              actions={
                <TabsList className="rounded-xl">
                  <TabsTrigger value="cards" className="rounded-lg px-3">
                    <LayoutGrid />
                    ბარათები
                  </TabsTrigger>
                  <TabsTrigger value="compare" className="rounded-lg px-3">
                    <Rows3 />
                    შედარება
                  </TabsTrigger>
                </TabsList>
              }
            />
            <TabsContent value="cards">
              <div className="grid gap-5 pt-2 md:grid-cols-2 xl:grid-cols-3">
                {packages.data.map((pkg) => (
                  <PricingCard key={pkg.id} pkg={pkg} />
                ))}
              </div>
            </TabsContent>
            <TabsContent value="compare">
              <ComparisonTable packages={packages.data} />
            </TabsContent>
          </Tabs>
        )}
      </section>

      <PaymentOptionsSection
        options={paymentOptions.data}
        isPending={paymentOptions.isPending}
        error={paymentOptions.error}
        onRetry={() => void paymentOptions.refetch()}
      />
    </div>
  )
}
