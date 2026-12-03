import { useMemo, useState } from "react"
import { ExternalLink, Loader2, Plus } from "lucide-react"
import { Link } from "react-router"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows, RowActions, type EditorState } from "@/components/admin/admin-ui"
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
import { cn } from "@/lib/utils"
import type { CompanyInfo, CompanySection } from "@/types/database"

const SECTIONS: {
  value: CompanySection
  title: string
  description: string
  usesIcon: boolean
  addLabel: string
}[] = [
  {
    value: "about",
    title: "კომპანიის შესახებ",
    description: "მთავარი შესავალი ტექსტი გვერდზე „LUMEN-ის შესახებ“.",
    usesIcon: false,
    addLabel: "ტექსტის დამატება",
  },
  {
    value: "mission",
    title: "მისია",
    description: "ჩანს გამოკვეთილ ბარათად შესავალი ტექსტის გვერდით.",
    usesIcon: false,
    addLabel: "მისიის დამატება",
  },
  {
    value: "value",
    title: "ფასეულობები",
    description: "მოკლე ბარათები იმაზე, რის მომხრეცაა LUMEN.",
    usesIcon: true,
    addLabel: "ფასეულობის დამატება",
  },
  {
    value: "service",
    title: "სერვისები",
    description: "რას გთავაზობთ LUMEN. რა შედის, ჩამოწერეთ ხაზებით, რომლებიც „- “ სიმბოლოთი იწყება.",
    usesIcon: true,
    addLabel: "სერვისის დამატება",
  },
]

const sectionMeta = (section: CompanySection) => SECTIONS.find((s) => s.value === section)!

type InfoForm = { section: CompanySection; title: string; content: string; icon: string; sortOrder: string }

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
  const item = state.open ? state.item : null
  const [form, setForm] = useState<InfoForm>({
    section: defaultSection,
    title: "",
    content: "",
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
    if (!form.title.trim()) next.title = "დაამატეთ სათაური."
    else if (form.title.trim().length > 160) next.title = "გამოიყენეთ მაქსიმუმ 160 სიმბოლო."
    if (form.content.length > 5000) next.content = "გამოიყენეთ მაქსიმუმ 5 000 სიმბოლო."
    setErrors(next)
    if (Object.keys(next).length) return

    try {
      await save.mutateAsync({
        id: item?.id,
        values: {
          section: form.section,
          title: form.title.trim(),
          content: form.content.trim(),
          icon: meta.usesIcon ? form.icon : null,
          sort_order: Number.parseInt(form.sortOrder, 10) || 0,
        },
      })
      toast.success(item ? "კომპანიის ინფორმაცია განახლდა" : "კომპანიის ინფორმაცია დაემატა", {
        description: "ცვლილებები უკვე ჩანს გვერდზე „LUMEN-ის შესახებ“.",
      })
      onClose()
    } catch (err) {
      toast.error("შენახვა ვერ მოხერხდა", { description: errorMessage(err) })
    }
  }

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{item ? "კომპანიის ინფორმაციის რედაქტირება" : `ახალი ჩანაწერი: ${meta.title}`}</DialogTitle>
            <DialogDescription>{meta.description}</DialogDescription>
          </DialogHeader>

          <div className={cn("grid gap-4", meta.usesIcon ? "sm:grid-cols-[1fr_1fr_10rem]" : "sm:grid-cols-[1fr_12rem]")}>
            <FormField label="განყოფილება" htmlFor="info-section">
              <Select value={form.section} onValueChange={(v) => set("section", v as CompanySection)}>
                <SelectTrigger id="info-section" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SECTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            {meta.usesIcon ? (
              <FormField label="ხატულა" htmlFor="info-icon">
                <Select value={form.icon} onValueChange={(v) => set("icon", v)}>
                  <SelectTrigger id="info-icon" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {Object.entries(COMPANY_ICONS).map(([name, Icon]) => (
                      <SelectItem key={name} value={name}>
                        <Icon />
                        <span>{ICON_LABELS[name] ?? name}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
            ) : null}
            <FormField label="რიგითობა" htmlFor="info-order">
              <Input
                id="info-order"
                type="number"
                inputMode="numeric"
                value={form.sortOrder}
                onChange={(e) => set("sortOrder", e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="სათაური" htmlFor="info-title" error={errors.title}>
            <Input
              id="info-title"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              placeholder="მაგ. ვებსაიტების დამზადება"
              maxLength={160}
              aria-invalid={Boolean(errors.title)}
            />
          </FormField>

          <FormField
            label="ტექსტი"
            htmlFor="info-content"
            error={errors.content}
            hint="აბზაცებს შორის დატოვეთ ცარიელი ხაზი. ჩამონათვალისთვის ხაზი დაიწყეთ „- “ სიმბოლოთი."
          >
            <Textarea
              id="info-content"
              value={form.content}
              onChange={(e) => set("content", e.target.value)}
              className="min-h-48 leading-relaxed"
              aria-invalid={Boolean(errors.content)}
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              გაუქმება
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? "ცვლილებების შენახვა" : "დამატება"}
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
      toast.success(`„${toDelete.title}“ წაიშალა`)
    } catch (err) {
      toast.error("წაშლა ვერ მოხერხდა", { description: errorMessage(err) })
      throw err
    }
  }

  if (info.error) return <ErrorState error={info.error} onRetry={() => void info.refetch()} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-dashed bg-card/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          აქ დამატებული ყველაფერი ჩანს გვერდზე <span className="font-medium text-foreground">„LUMEN-ის შესახებ“</span>.
        </p>
        <Button asChild variant="outline" size="sm">
          <Link to="/">
            გვერდის ნახვა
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
              title={section.title}
              description={section.description}
              actions={
                <Button variant="outline" size="sm" onClick={() => openNew(section.value)}>
                  <Plus data-icon="inline-start" />
                  {section.addLabel}
                </Button>
              }
            >
              {info.isPending ? (
                <ListSkeletonRows rows={2} />
              ) : !items.length ? (
                <p className="px-6 py-8 text-center text-sm text-muted-foreground">აქ ჯერ არაფერია.</p>
              ) : (
                <ul className="divide-y">
                  {items.map((item) => {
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
                          onEdit={() => setEditor({ open: true, item })}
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
        title={`წავშალოთ „${toDelete?.title ?? ""}“?`}
        description="ეს წაიშლება გვერდიდან „LUMEN-ის შესახებ“. ამ მოქმედების გაუქმება შეუძლებელია."
        onConfirm={confirmDelete}
      />
    </div>
  )
}
