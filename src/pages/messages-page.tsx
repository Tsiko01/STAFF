import { useMemo, useState } from "react"
import { ArrowRight, ChevronDown, MessagesSquare, Search, X } from "lucide-react"
import { Link } from "react-router"

import { CopyButton } from "@/components/common/copy-button"
import { PageHeader } from "@/components/common/page-header"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useCategories, useTemplates } from "@/lib/data"
import { cn } from "@/lib/utils"
import { useAuth } from "@/providers/auth-provider"
import type { MessageTemplate } from "@/types/database"

const ALL = "all"
const UNCATEGORIZED = "uncategorized"
const LONG_MESSAGE_LINES = 9

function TemplateCard({
  template,
  categoryName,
}: {
  template: MessageTemplate
  categoryName?: string
}) {
  const [expanded, setExpanded] = useState(false)
  const isLong =
    template.content.split("\n").length > LONG_MESSAGE_LINES || template.content.length > 520

  return (
    <article className="flex flex-col rounded-2xl border bg-card p-5 transition-shadow hover:shadow-[0_6px_24px_-12px_oklch(0.2_0.02_262/18%)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          {categoryName ? (
            <Badge variant="secondary" className="rounded-md font-medium text-muted-foreground">
              {categoryName}
            </Badge>
          ) : null}
          <h3 className="text-base leading-snug font-semibold">{template.title}</h3>
          {template.description ? (
            <p className="text-sm text-muted-foreground">{template.description}</p>
          ) : null}
        </div>
        <CopyButton text={template.content} className="shrink-0" />
      </div>

      <div className="relative mt-4 flex-1">
        <div
          className={cn(
            "rounded-xl border border-border/70 bg-secondary/50 p-4 text-[0.85rem] leading-relaxed whitespace-pre-wrap text-foreground/85",
            isLong && !expanded && "max-h-60 overflow-hidden"
          )}
        >
          {template.content}
        </div>
        {isLong && !expanded ? (
          <div
            className="pointer-events-none absolute inset-x-px bottom-px h-16 rounded-b-xl bg-gradient-to-t from-secondary to-transparent"
            aria-hidden="true"
          />
        ) : null}
      </div>

      {isLong ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 self-start text-muted-foreground"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          <ChevronDown
            className={cn("transition-transform", expanded && "rotate-180")}
            data-icon="inline-start"
          />
          {expanded ? "ნაკლების ჩვენება" : "სრული შეტყობინების ჩვენება"}
        </Button>
      ) : null}
    </article>
  )
}

function TemplatesSkeleton() {
  return (
    <div className="grid gap-5 lg:grid-cols-2" aria-label="შეტყობინებები იტვირთება">
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-72 rounded-2xl" />
      ))}
    </div>
  )
}

export function MessagesPage() {
  const { isAdmin } = useAuth()
  const categories = useCategories()
  const templates = useTemplates()
  const [activeCategory, setActiveCategory] = useState(ALL)
  const [query, setQuery] = useState("")

  const categoryNames = useMemo(
    () => new Map((categories.data ?? []).map((c) => [c.id, c.name])),
    [categories.data]
  )

  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of templates.data ?? []) {
      const key = t.category_id && categoryNames.has(t.category_id) ? t.category_id : UNCATEGORIZED
      map.set(key, (map.get(key) ?? 0) + 1)
    }
    return map
  }, [templates.data, categoryNames])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (templates.data ?? []).filter((t) => {
      const key = t.category_id && categoryNames.has(t.category_id) ? t.category_id : UNCATEGORIZED
      if (activeCategory !== ALL && key !== activeCategory) return false
      if (!q) return true
      return [t.title, t.description, t.content, categoryNames.get(t.category_id ?? "") ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
    })
  }, [templates.data, activeCategory, query, categoryNames])

  const isPending = categories.isPending || templates.isPending
  const error = categories.error ?? templates.error
  const total = templates.data?.length ?? 0
  const hasUncategorized = (counts.get(UNCATEGORIZED) ?? 0) > 0

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="კომუნიკაცია კლიენტებთან"
        title="შეტყობინებები კლიენტებისთვის"
        description="მზა შეტყობინებები საუბრის ყველა ეტაპისთვის. შეცვალეთ [ფრჩხილებში] მოცემული ნაწილები, შემდეგ დააკოპირეთ და გაგზავნეთ."
      />

      {isPending ? (
        <TemplatesSkeleton />
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void categories.refetch()
            void templates.refetch()
          }}
        />
      ) : total === 0 ? (
        <EmptyState
          icon={MessagesSquare}
          title="შეტყობინებების შაბლონები ჯერ არ არის"
          description="კლიენტებთან დასაკავშირებელი შაბლონები აქ გამოჩნდება, როგორც კი ადმინისტრატორი დაამატებს."
          action={
            isAdmin ? (
              <Button asChild variant="outline">
                <Link to="/admin/templates">
                  შაბლონების დამატება
                  <ArrowRight data-icon="inline-end" />
                </Link>
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col gap-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="შეტყობინებების ძებნა…"
                className="h-10 rounded-xl bg-card pr-9 pl-9"
                aria-label="შეტყობინებების ძებნა"
              />
              {query ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="absolute top-1/2 right-2 -translate-y-1/2"
                  onClick={() => setQuery("")}
                  aria-label="ძებნის გასუფთავება"
                >
                  <X />
                </Button>
              ) : null}
            </div>

            <Tabs value={activeCategory} onValueChange={setActiveCategory}>
              <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
                <TabsList className="w-max flex-nowrap justify-start gap-1 rounded-xl bg-secondary p-1 group-data-horizontal/tabs:h-auto sm:w-auto sm:flex-wrap">
                  <TabsTrigger value={ALL} className="h-8 flex-none rounded-lg px-3">
                    ყველა <span className="text-muted-foreground tabular-nums">{total}</span>
                  </TabsTrigger>
                  {(categories.data ?? []).map((category) => (
                    <TabsTrigger key={category.id} value={category.id} className="h-8 flex-none rounded-lg px-3">
                      {category.name}
                      <span className="text-muted-foreground tabular-nums">
                        {counts.get(category.id) ?? 0}
                      </span>
                    </TabsTrigger>
                  ))}
                  {hasUncategorized ? (
                    <TabsTrigger value={UNCATEGORIZED} className="h-8 flex-none rounded-lg px-3">
                      კატეგორიის გარეშე
                      <span className="text-muted-foreground tabular-nums">
                        {counts.get(UNCATEGORIZED)}
                      </span>
                    </TabsTrigger>
                  ) : null}
                </TabsList>
              </div>
            </Tabs>
          </div>

          {visible.length ? (
            <div className="grid gap-5 lg:grid-cols-2">
              {visible.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  categoryName={
                    activeCategory === ALL
                      ? categoryNames.get(template.category_id ?? "")
                      : undefined
                  }
                />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Search}
              title={query ? "თქვენს ძებნას შეტყობინება არ შეესაბამება" : "ამ კატეგორიაში შეტყობინებები ჯერ არ არის"}
              description={
                query ? "სცადეთ სხვა სიტყვა ან გაასუფთავეთ ძებნა." : "აირჩიეთ სხვა კატეგორია ზემოთ."
              }
              action={
                query ? (
                  <Button variant="outline" onClick={() => setQuery("")}>
                    ძებნის გასუფთავება
                  </Button>
                ) : null
              }
            />
          )}
        </div>
      )}
    </div>
  )
}
