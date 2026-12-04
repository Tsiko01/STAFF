import { useMemo, useState } from "react"
import { ExternalLink, Loader2, Plus } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"

import { AdminCard, EnglishFields, ListSkeletonRows, RowActions, type EditorState } from "@/components/admin/admin-ui"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { FormField } from "@/components/common/form-field"
import { COMPANY_ICONS, ICON_LABELS, iconFor } from "@/components/common/icon-map"
import { ErrorState } from "@/components/common/states"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useCompanyInfo, useDeleteRow, useSaveRow } from "@/lib/data"
import { errorMessage } from "@/lib/format"
import { useLang, useT, type Text } from "@/lib/i18n"
import { localizeCompanyInfo } from "@/lib/localize"
import { cn } from "@/lib/utils"
import type { CompanyInfo, CompanySection } from "@/types/database"

const SECTIONS: {
  value: CompanySection
  title: Text
  description: Text
  usesIcon: boolean
  addLabel: Text
}[] = [
  {
    value: "about",
    title: ["კომპანიის შესახებ", "About the company"],
    description: ["მთავარი შესავალი ტექსტი გვერდზე „LUMEN-ის შესახებ“.", 'The main intro text on the "About LUMEN" page.'],
    usesIcon: false,
    addLabel: ["ტექსტის დამატება", "Add text"],
  },
  {
    value: "mission",
    title: ["მისია", "Mission"],
    description: ["ჩანს გამოკვეთილ ბარათად შესავალი ტექსტის გვერდით.", "Shown as a highlighted card next to the intro text."],
    usesIcon: false,
    addLabel: ["მისიის დამატება", "Add mission"],
  },
  {
    value: "value",
    title: ["ფასეულობები", "Values"],
    description: ["მოკლე ბარათები იმაზე, რის მომხრეცაა LUMEN.", "Short cards about what LUMEN stands for."],
    usesIcon: true,
    addLabel: ["ფასეულობის დამატება", "Add value"],
  },
  {
    value: "service",
    title: ["სერვისები", "Services"],
    description: [
      "რას გთავაზობთ LUMEN. რა შედის, ჩამოწერეთ ხაზებით, რომლებიც „- “ სიმბოლოთი იწყება.",
      'What LUMEN offers. List what\'s included on lines starting with "- ".',
    ],
    usesIcon: true,
    addLabel: ["სერვისის დამატება", "Add service"],
  },
]

const sectionMeta = (section: CompanySection) => SECTIONS.find((s) => s.value === section)!

type InfoForm = {
  section: CompanySection
  title: string
  content: string
  titleEn: string
  contentEn: string
  icon: string
  sortOrder: string
}

function CompanyInfoDialog({
  state,
  defaultSection,
  nextSortOrder,
  onClose,
}: {
  state: EditorState<CompanyInfo>
  defaultSection: CompanySection
  nextSortOrder: (section: CompanySection) => number
  onClose: () => void
}) {
  const save = useSaveRow("company_information")
  const t = useT()
  const item = state.open ? state.item : null
  const [form, setForm] = useState<InfoForm>({
    section: defaultSection,
    title: "",
    content: "",
    titleEn: "",
    contentEn: "",
    icon: "sparkles",
    sortOrder: "0",
  })
  const [errors, setErrors] = useState<Partial<Record<keyof InfoForm, string>>>({})

  // Reset the form each time the dialog opens (not on background refreshes).
  const [wasOpen, setWasOpen] = useState(false)
  if (state.open !== wasOpen) {
    setWasOpen(state.open)
    if (state.open) {
      setErrors({})
      setForm({
        section: item?.section ?? defaultSection,
        title: item?.title ?? "",
        content: item?.content ?? "",
        titleEn: item?.title_en ?? "",
        contentEn: item?.content_en ?? "",
        icon: item?.icon ?? "sparkles",
        sortOrder: String(item?.sort_order ?? nextSortOrder(item?.section ?? defaultSection)),
      })
    }
  }

  const meta = sectionMeta(form.section)
  const set = <K extends keyof InfoForm>(key: K, value: InfoForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const next: typeof errors = {}
    if (!form.title.trim()) next.title = t("დაამატეთ სათაური.", "Add a title.")
    else if (form.title.trim().length > 160) next.title = t("გამოიყენეთ მაქსიმუმ 160 სიმბოლო.", "Use at most 160 characters.")
    if (form.content.length > 5000) next.content = t("გამოიყენეთ მაქსიმუმ 5 000 სიმბოლო.", "Use at most 5,000 characters.")
    if (form.contentEn.length > 5000) next.contentEn = t("გამოიყენეთ მაქსიმუმ 5 000 სიმბოლო.", "Use at most 5,000 characters.")
    setErrors(next)
    if (Object.keys(next).length) return

    try {
      await save.mutateAsync({
        id: item?.id,
        values: {
          section: form.section,
          title: form.title.trim(),
          content: form.content.trim(),
          title_en: form.titleEn.trim(),
          content_en: form.contentEn.trim(),
          icon: meta.usesIcon ? form.icon : null,
          sort_order: Number.parseInt(form.sortOrder, 10) || 0,
        },
      })
      toast.success(
        item
          ? t("კომპანიის ინფორმაცია განახლდა", "Company information updated")
          : t("კომპანიის ინფორმაცია დაემატა", "Company information added"),
        {
          description: t(
            "ცვლილებები უკვე ჩანს გვერდზე „LUMEN-ის შესახებ“.",
            'Changes are already visible on the "About LUMEN" page.'
          ),
        }
      )
      onClose()
    } catch (err) {
      toast.error(t("შენახვა ვერ მოხერხდა", "Couldn't save"), { description: errorMessage(err) })
    }
  }

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>
              {item
                ? t("კომპანიის ინფორმაციის რედაქტირება", "Edit company information")
                : `${t("ახალი ჩანაწერი", "New entry")}: ${t(...meta.title)}`}
            </DialogTitle>
            <DialogDescription>{t(...meta.description)}</DialogDescription>
          </DialogHeader>

          <div className={cn("grid gap-4", meta.usesIcon ? "sm:grid-cols-[1fr_1fr_10rem]" : "sm:grid-cols-[1fr_12rem]")}>
            <FormField label={t("განყოფილება", "Section")} htmlFor="info-section">
              <Select value={form.section} onValueChange={(v) => set("section", v as CompanySection)}>
                <SelectTrigger id="info-section" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SECTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {t(...s.title)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            {meta.usesIcon ? (
              <FormField label={t("ხატულა", "Icon")} htmlFor="info-icon">
                <Select value={form.icon} onValueChange={(v) => set("icon", v)}>
                  <SelectTrigger id="info-icon" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {Object.entries(COMPANY_ICONS).map(([name, Icon]) => (
                      <SelectItem key={name} value={name}>
                        <Icon />
                        <span>{ICON_LABELS[name] ? t(...ICON_LABELS[name]) : name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}
            <FormField label={t("რიგითობა", "Order")} htmlFor="info-order">
              <Input
                id="info-order"
                type="number"
                inputMode="numeric"
                value={form.sortOrder}
                onChange={(e) => set("sortOrder", e.target.value)}
              />
            </FormField>
          </div>

          <FormField label={t("სათაური", "Title")} htmlFor="info-title" error={errors.title}>
            <Input
              id="info-title"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder={t("მაგ. ვებსაიტების დამზადება", "e.g. Website development")}
              maxLength={160}
              aria-invalid={Boolean(errors.title)}
            />
          </FormField>

          <FormField
            label={t("ტექსტი", "Text")}
            htmlFor="info-content"
            error={errors.content}
            hint={t(
              "აბზაცებს შორის დატოვეთ ცარიელი ხაზი. ჩამონათვალისთვის ხაზი დაიწყეთ „- “ სიმბოლოთი.",
              'Leave a blank line between paragraphs. For a list, start each line with "- ".'
            )}
          >
            <Textarea
              id="info-content"
              value={form.content}
              onChange={(e) => set("content", e.target.value)}
              className="min-h-48 leading-relaxed"
              aria-invalid={Boolean(errors.content)}
            />
          </FormField>

          <EnglishFields>
            <FormField label={t("სათაური ინგლისურად", "Title in English")} htmlFor="info-title-en" optional>
              <Input
                id="info-title-en"
                lang="en"
                value={form.titleEn}
                onChange={(e) => set("titleEn", e.target.value)}
                placeholder={t("ჩაწერეთ ინგლისურად…", "e.g. Website development")}
                maxLength={160}
              />
            </FormField>
            <FormField label={t("ტექსტი ინგლისურად", "Text in English")} htmlFor="info-content-en" optional error={errors.contentEn}>
              <Textarea
                id="info-content-en"
                lang="en"
                value={form.contentEn}
                onChange={(e) => set("contentEn", e.target.value)}
                className="min-h-36 leading-relaxed"
              />
            </FormField>
          </EnglishFields>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              {t("გაუქმება", "Cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? t("ცვლილებების შენახვა", "Save changes") : t("დამატება", "Add")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function AdminCompanyPage() {
  const info = useCompanyInfo()
  const deleteInfo = useDeleteRow("company_information")
  const [editor, setEditor] = useState<EditorState<CompanyInfo>>({ open: false })
  const [newSection, setNewSection] = useState<CompanySection>("about")
  const [toDelete, setToDelete] = useState<CompanyInfo | null>(null)
  const t = useT()
  const lang = useLang()

  const bySection = useMemo(() => {
    const map = new Map<CompanySection, CompanyInfo[]>()
    for (const s of SECTIONS) map.set(s.value, [])
    for (const item of info.data ?? []) map.get(item.section)?.push(item)
    return map
  }, [info.data])

  const nextSortOrder = (section: CompanySection) => {
    const items = bySection.get(section) ?? []
    return items.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 0
  }

  const openNew = (section: CompanySection) => {
    setNewSection(section)
    setEditor({ open: true, item: null })
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    try {
      await deleteInfo.mutateAsync(toDelete.id)
      toast.success(t(`„${toDelete.title}“ წაიშალა`, `"${toDelete.title}" deleted`))
    } catch (err) {
      toast.error(t("წაშლა ვერ მოხერხდა", "Couldn't delete"), { description: errorMessage(err) })
      throw err
    }
  }

  if (info.error) return <ErrorState error={info.error} onRetry={() => void info.refetch()} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-dashed bg-card/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {t(
            <>
              აქ დამატებული ყველაფერი ჩანს გვერდზე <span className="font-medium text-foreground">„LUMEN-ის შესახებ“</span>.
            </>,
            <>
              Everything added here appears on the <span className="font-medium text-foreground">"About LUMEN"</span> page.
            </>
          )}
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/">
            {t("გვერდის ნახვა", "View page")}
            <ExternalLink data-icon="inline-end" />
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {SECTIONS.map((section) => {
          const items = bySection.get(section.value) ?? []
          return (
            <AdminCard
              key={section.value}
              title={t(...section.title)}
              description={t(...section.description)}
              actions={
                <Button variant="outline" size="sm" onClick={() => openNew(section.value)}>
                  <Plus data-icon="inline-start" />
                  {t(...section.addLabel)}
                </Button>
              }
            >
              {info.isPending ? (
                <ListSkeletonRows rows={2} />
              ) : !items.length ? (
                <p className="px-6 py-8 text-center text-sm text-muted-foreground">{t("აქ ჯერ არაფერია.", "Nothing here yet.")}</p>
              ) : (
                <ul className="divide-y">
                  {items.map((raw) => {
                    const item = localizeCompanyInfo(raw, lang)
                    const Icon = iconFor(item.icon)
                    return (
                      <li key={item.id} className="flex items-start gap-3 px-5 py-4 sm:px-6">
                        {section.usesIcon ? (
                          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-lumen-soft text-lumen-strong ring-1 ring-lumen/30">
                            <Icon className="size-4" />
                          </span>
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{item.title}</p>
                          {item.content ? (
                            <p className="line-clamp-2 text-sm whitespace-pre-line text-muted-foreground">
                              {item.content}
                            </p>
                          ) : null}
                        </div>
                        <RowActions
                          label={item.title}
                          onEdit={() => setEditor({ open: true, item: raw })}
                          onDelete={() => setToDelete(item)}
                        />
                      </li>
                    )
                  })}
                </ul>
              )}
            </AdminCard>
          )
        })}
      </div>

      <CompanyInfoDialog
        state={editor}
        defaultSection={newSection}
        nextSortOrder={nextSortOrder}
        onClose={() => setEditor({ open: false })}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={t(`წავშალოთ „${toDelete?.title ?? ""}“?`, `Delete "${toDelete?.title ?? ""}"?`)}
        description={t(
          "ეს წაიშლება გვერდიდან „LUMEN-ის შესახებ“. ამ მოქმედების გაუქმება შეუძლებელია.",
          'This will be removed from the "About LUMEN" page. This can\'t be undone.'
        )}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
