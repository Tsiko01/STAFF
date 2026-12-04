import { useMemo, useState } from "react"
import { FolderPlus, Loader2, MessageSquarePlus, MessagesSquare, Search, Tags } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, EnglishFields, ListSkeletonRows, RowActions, type EditorState } from "@/components/admin/admin-ui"
import { ConfirmDialog } from "@/components/common/confirm-dialog"
import { FormField } from "@/components/common/form-field"
import { EmptyState, ErrorState } from "@/components/common/states"
import { Badge } from "@/components/ui/badge"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useCategories, useDeleteRow, useSaveRow, useTemplates } from "@/lib/data"
import { errorMessage, formatDate } from "@/lib/format"
import { useLang, useT } from "@/lib/i18n"
import { localizeCategory, localizeTemplate } from "@/lib/localize"
import type { MessageCategory, MessageTemplate } from "@/types/database"

const NO_CATEGORY = "none"
const ALL = "all"

// -----------------------------------------------------------------------------
// Category dialog
// -----------------------------------------------------------------------------

function CategoryDialog({
  state,
  onClose,
  nextSortOrder,
}: {
  state: EditorState<MessageCategory>
  onClose: () => void
  nextSortOrder: number
}) {
  const save = useSaveRow("message_categories")
  const t = useT()
  const item = state.open ? state.item : null
  const [name, setName] = useState("")
  const [nameEn, setNameEn] = useState("")
  const [sortOrder, setSortOrder] = useState("0")
  const [error, setError] = useState<string>()

  // Reset the form each time the dialog opens (not on background refreshes).
  const [wasOpen, setWasOpen] = useState(false)
  if (state.open !== wasOpen) {
    setWasOpen(state.open)
    if (state.open) {
      setName(item?.name ?? "")
      setNameEn(item?.name_en ?? "")
      setSortOrder(String(item?.sort_order ?? nextSortOrder))
      setError(undefined)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError(t("მიუთითეთ კატეგორიის სახელი.", "Enter a category name."))
    if (trimmed.length > 80) return setError(t("გამოიყენეთ მაქსიმუმ 80 სიმბოლო.", "Use at most 80 characters."))
    try {
      await save.mutateAsync({
        id: item?.id,
        values: { name: trimmed, name_en: nameEn.trim(), sort_order: Number.parseInt(sortOrder, 10) || 0 },
      })
      toast.success(item ? t("კატეგორია განახლდა", "Category updated") : t("კატეგორია შეიქმნა", "Category created"))
      onClose()
    } catch (err) {
      toast.error(t("კატეგორიის შენახვა ვერ მოხერხდა", "Couldn't save category"), { description: errorMessage(err) })
    }
  }

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{item ? t("კატეგორიის გადარქმევა", "Rename category") : t("ახალი კატეგორია", "New category")}</DialogTitle>
            <DialogDescription>
              {t(
                "კატეგორიები აჯგუფებს შაბლონებს გვერდზე „შეტყობინებები კლიენტებისთვის“.",
                'Categories group templates on the "Client messages" page.'
              )}
            </DialogDescription>
          </DialogHeader>
          <FormField label={t("სახელი", "Name")} htmlFor="category-name" error={error}>
            <Input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("მაგ. განმეორებითი შეტყობინებები", "e.g. Follow-up messages")}
              maxLength={80}
              autoFocus
              aria-invalid={Boolean(error)}
            />
          </FormField>
          <EnglishFields>
            <FormField label={t("სახელი ინგლისურად", "Name in English")} htmlFor="category-name-en" optional>
              <Input
                id="category-name-en"
                lang="en"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder={t("ჩაწერეთ ინგლისურად…", "e.g. Follow-up messages")}
                maxLength={80}
              />
            </FormField>
          </EnglishFields>
          <FormField
            label={t("რიგითობა", "Order")}
            htmlFor="category-order"
            hint={t("უფრო მცირე ნომრის მქონე ჩანაწერი პირველი ჩანს.", "Entries with a lower number appear first.")}
          >
            <Input
              id="category-order"
              type="number"
              inputMode="numeric"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="w-28"
            />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              {t("გაუქმება", "Cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? t("ცვლილებების შენახვა", "Save changes") : t("კატეგორიის შექმნა", "Create category")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// -----------------------------------------------------------------------------
// Template dialog
// -----------------------------------------------------------------------------

type TemplateForm = {
  title: string
  categoryId: string
  description: string
  content: string
  titleEn: string
  descriptionEn: string
  contentEn: string
  sortOrder: string
}

function TemplateDialog({
  state,
  onClose,
  categories,
}: {
  state: EditorState<MessageTemplate>
  onClose: () => void
  categories: MessageCategory[]
}) {
  const save = useSaveRow("message_templates")
  const lang = useLang()
  const t = useT()
  const item = state.open ? state.item : null
  const [form, setForm] = useState<TemplateForm>({
    title: "",
    categoryId: NO_CATEGORY,
    description: "",
    content: "",
    titleEn: "",
    descriptionEn: "",
    contentEn: "",
    sortOrder: "0",
  })
  const [errors, setErrors] = useState<Partial<Record<keyof TemplateForm, string>>>({})

  // Reset the form each time the dialog opens (not on background refreshes).
  const [wasOpen, setWasOpen] = useState(false)
  if (state.open !== wasOpen) {
    setWasOpen(state.open)
    if (state.open) {
      setForm({
        title: item?.title ?? "",
        categoryId: item?.category_id ?? categories[0]?.id ?? NO_CATEGORY,
        description: item?.description ?? "",
        content: item?.content ?? "",
        titleEn: item?.title_en ?? "",
        descriptionEn: item?.description_en ?? "",
        contentEn: item?.content_en ?? "",
        sortOrder: String(item?.sort_order ?? 0),
      })
      setErrors({})
    }
  }

  const set = <K extends keyof TemplateForm>(key: K, value: TemplateForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const next: typeof errors = {}
    if (!form.title.trim()) next.title = t("დაამატეთ სათაური.", "Add a title.")
    else if (form.title.trim().length > 160) next.title = t("გამოიყენეთ მაქსიმუმ 160 სიმბოლო.", "Use at most 160 characters.")
    if (form.description.length > 500) next.description = t("გამოიყენეთ მაქსიმუმ 500 სიმბოლო.", "Use at most 500 characters.")
    if (!form.content.trim())
      next.content = t("დაწერეთ შეტყობინება, რომელსაც თანამშრომლები დააკოპირებენ.", "Write the message staff will copy.")
    else if (form.content.length > 10000) next.content = t("გამოიყენეთ მაქსიმუმ 10 000 სიმბოლო.", "Use at most 10,000 characters.")
    if (form.descriptionEn.length > 500) next.descriptionEn = t("გამოიყენეთ მაქსიმუმ 500 სიმბოლო.", "Use at most 500 characters.")
    if (form.contentEn.length > 10000) next.contentEn = t("გამოიყენეთ მაქსიმუმ 10 000 სიმბოლო.", "Use at most 10,000 characters.")
    setErrors(next)
    if (Object.keys(next).length) return

    try {
      await save.mutateAsync({
        id: item?.id,
        values: {
          title: form.title.trim(),
          category_id: form.categoryId === NO_CATEGORY ? null : form.categoryId,
          description: form.description.trim(),
          content: form.content.replace(/\s+$/, ""),
          title_en: form.titleEn.trim(),
          description_en: form.descriptionEn.trim(),
          content_en: form.contentEn.replace(/\s+$/, ""),
          sort_order: Number.parseInt(form.sortOrder, 10) || 0,
        },
      })
      toast.success(item ? t("შაბლონი განახლდა", "Template updated") : t("შაბლონი შეიქმნა", "Template created"), {
        description: t(
          "ის უკვე ჩანს გვერდზე „შეტყობინებები კლიენტებისთვის“.",
          'It\'s already visible on the "Client messages" page.'
        ),
      })
      onClose()
    } catch (err) {
      toast.error(t("შაბლონის შენახვა ვერ მოხერხდა", "Couldn't save template"), { description: errorMessage(err) })
    }
  }

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{item ? t("შაბლონის რედაქტირება", "Edit template") : t("შეტყობინების ახალი შაბლონი", "New message template")}</DialogTitle>
            <DialogDescription>
              {t(
                "თანამშრომლები შეტყობინებას ზუსტად ისე აკოპირებენ, როგორც დაწერილია. [ფრჩხილებში] ჩასვით ის ნაწილები, რომლებიც მათ უნდა შეცვალონ.",
                "Staff copy the message exactly as written. Put the parts they need to change in [brackets]."
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 sm:grid-cols-[1fr_14rem]">
            <FormField label={t("სათაური", "Title")} htmlFor="template-title" error={errors.title}>
              <Input
                id="template-title"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder={t("მაგ. პირველი გაცნობა", "e.g. First introduction")}
                maxLength={160}
                aria-invalid={Boolean(errors.title)}
              />
            </FormField>
            <FormField label={t("კატეგორია", "Category")} htmlFor="template-category">
              <Select value={form.categoryId} onValueChange={(v) => set("categoryId", v)}>
                <SelectTrigger id="template-category" className="w-full">
                  <SelectValue placeholder={t("აირჩიეთ კატეგორია", "Choose a category")} />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {localizeCategory(c, lang).name}
                    </SelectItem>
                  ))}
                  <SelectItem value={NO_CATEGORY}>{t("კატეგორიის გარეშე", "Uncategorized")}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField
            label={t("მოკლე აღწერა", "Short description")}
            htmlFor="template-description"
            optional
            hint={t("როდის უნდა გამოიყენონ თანამშრომლებმა ეს შეტყობინება?", "When should staff use this message?")}
            error={errors.description}
          >
            <Input
              id="template-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder={t("მაგ. გაგზავნეთ პირველი შეტყობინებიდან 3–5 დღეში", "e.g. Send 3–5 days after the first message")}
              maxLength={500}
            />
          </FormField>

          <FormField
            label={t("შეტყობინება", "Message")}
            htmlFor="template-content"
            error={errors.content}
            hint={t(`${form.content.length} / 10 000 სიმბოლო`, `${form.content.length} / 10,000 characters`)}
          >
            <Textarea
              id="template-content"
              value={form.content}
              onChange={(e) => set("content", e.target.value)}
              placeholder={t("გამარჯობა, [სახელი]!\n\n…", "Hello, [name]!\n\n…")}
              className="min-h-64 font-[inherit] leading-relaxed"
              aria-invalid={Boolean(errors.content)}
            />
          </FormField>

          <EnglishFields>
            <FormField label={t("სათაური ინგლისურად", "Title in English")} htmlFor="template-title-en" optional>
              <Input
                id="template-title-en"
                lang="en"
                value={form.titleEn}
                onChange={(e) => set("titleEn", e.target.value)}
                placeholder={t("ჩაწერეთ ინგლისურად…", "e.g. First introduction")}
                maxLength={160}
              />
            </FormField>
            <FormField
              label={t("მოკლე აღწერა ინგლისურად", "Short description in English")}
              htmlFor="template-description-en"
              optional
              error={errors.descriptionEn}
            >
              <Input
                id="template-description-en"
                lang="en"
                value={form.descriptionEn}
                onChange={(e) => set("descriptionEn", e.target.value)}
                maxLength={500}
              />
            </FormField>
            <FormField
              label={t("შეტყობინება ინგლისურად", "Message in English")}
              htmlFor="template-content-en"
              optional
              error={errors.contentEn}
              hint={t(`${form.contentEn.length} / 10 000 სიმბოლო`, `${form.contentEn.length} / 10,000 characters`)}
            >
              <Textarea
                id="template-content-en"
                lang="en"
                value={form.contentEn}
                onChange={(e) => set("contentEn", e.target.value)}
                placeholder={t("ჩაწერეთ შეტყობინება ინგლისურად…", "Hello, [name]!\n\n…")}
                className="min-h-48 font-[inherit] leading-relaxed"
              />
            </FormField>
          </EnglishFields>

          <FormField
            label={t("რიგითობა", "Order")}
            htmlFor="template-order"
            hint={t("უფრო მცირე ნომრის მქონე ჩანაწერი პირველი ჩანს.", "Entries with a lower number appear first.")}
          >
            <Input
              id="template-order"
              type="number"
              inputMode="numeric"
              value={form.sortOrder}
              onChange={(e) => set("sortOrder", e.target.value)}
              className="w-28"
            />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
              {t("გაუქმება", "Cancel")}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? t("ცვლილებების შენახვა", "Save changes") : t("შაბლონის შექმნა", "Create template")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// -----------------------------------------------------------------------------
// Page
// -----------------------------------------------------------------------------

export function AdminTemplatesPage() {
  const categories = useCategories()
  const templates = useTemplates()
  const deleteCategory = useDeleteRow("message_categories")
  const deleteTemplate = useDeleteRow("message_templates")

  const [categoryEditor, setCategoryEditor] = useState<EditorState<MessageCategory>>({ open: false })
  const [templateEditor, setTemplateEditor] = useState<EditorState<MessageTemplate>>({ open: false })
  const [categoryToDelete, setCategoryToDelete] = useState<MessageCategory | null>(null)
  const [templateToDelete, setTemplateToDelete] = useState<MessageTemplate | null>(null)
  const [filter, setFilter] = useState(ALL)
  const [query, setQuery] = useState("")
  const t = useT()
  const lang = useLang()

  const categoryList = useMemo(() => categories.data ?? [], [categories.data])
  const categoryNames = useMemo(
    () => new Map(categoryList.map((c) => [c.id, localizeCategory(c, lang).name])),
    [categoryList, lang]
  )
  const countByCategory = useMemo(() => {
    const map = new Map<string, number>()
    for (const tpl of templates.data ?? []) {
      if (tpl.category_id) map.set(tpl.category_id, (map.get(tpl.category_id) ?? 0) + 1)
    }
    return map
  }, [templates.data])

  const visibleTemplates = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (templates.data ?? []).filter((tpl) => {
      if (filter === NO_CATEGORY && tpl.category_id) return false
      if (filter !== ALL && filter !== NO_CATEGORY && tpl.category_id !== filter) return false
      return (
        !q ||
        [tpl.title, tpl.description, tpl.content, tpl.title_en, tpl.description_en, tpl.content_en]
          .join(" ")
          .toLowerCase()
          .includes(q)
      )
    })
  }, [templates.data, filter, query])

  const nextCategoryOrder = categoryList.length
    ? Math.max(...categoryList.map((c) => c.sort_order)) + 1
    : 0

  const confirmDeleteCategory = async () => {
    if (!categoryToDelete) return
    try {
      await deleteCategory.mutateAsync(categoryToDelete.id)
      const name = localizeCategory(categoryToDelete, lang).name
      toast.success(t(`„${name}“ წაიშალა`, `"${name}" deleted`))
      if (filter === categoryToDelete.id) setFilter(ALL)
    } catch (err) {
      toast.error(t("კატეგორიის წაშლა ვერ მოხერხდა", "Couldn't delete category"), { description: errorMessage(err) })
      throw err
    }
  }

  const confirmDeleteTemplate = async () => {
    if (!templateToDelete) return
    try {
      await deleteTemplate.mutateAsync(templateToDelete.id)
      const title = localizeTemplate(templateToDelete, lang).title
      toast.success(t(`„${title}“ წაიშალა`, `"${title}" deleted`))
    } catch (err) {
      toast.error(t("შაბლონის წაშლა ვერ მოხერხდა", "Couldn't delete template"), { description: errorMessage(err) })
      throw err
    }
  }

  const deletingCategoryCount = categoryToDelete ? countByCategory.get(categoryToDelete.id) ?? 0 : 0

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_20rem] xl:items-start">
      {/* Templates */}
      <AdminCard
        title={t("შეტყობინებების შაბლონები", "Message templates")}
        description={t(
          "მზა შეტყობინებები, რომლებიც ჩანს გვერდზე „შეტყობინებები კლიენტებისთვის“.",
          'Ready-made messages shown on the "Client messages" page.'
        )}
        actions={
          <Button onClick={() => setTemplateEditor({ open: true, item: null })}>
            <MessageSquarePlus data-icon="inline-start" />
            {t("ახალი შაბლონი", "New template")}
          </Button>
        }
        className="order-1 min-w-0"
      >
        {templates.isPending || categories.isPending ? (
          <ListSkeletonRows />
        ) : templates.error || categories.error ? (
          <ErrorState
            className="m-5 border-0"
            error={templates.error ?? categories.error}
            onRetry={() => {
              void templates.refetch()
              void categories.refetch()
            }}
          />
        ) : !templates.data.length ? (
          <EmptyState
            className="m-5"
            icon={MessagesSquare}
            title={t("შაბლონები ჯერ არ არის", "No templates yet")}
            description={t(
              "შექმენით პირველი შეტყობინება, რომელსაც გუნდი დააკოპირებს და კლიენტებს გაუგზავნის.",
              "Create the first message the team will copy and send to clients."
            )}
            action={
              <Button onClick={() => setTemplateEditor({ open: true, item: null })}>
                <MessageSquarePlus data-icon="inline-start" />
                {t("ახალი შაბლონი", "New template")}
              </Button>
            }
          />
        ) : (
          <>
            <div className="flex flex-col gap-2 border-b px-5 py-3 sm:flex-row sm:px-6">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("შაბლონების ძებნა…", "Search templates…")}
                  className="pl-9"
                  aria-label={t("შაბლონების ძებნა", "Search templates")}
                />
              </div>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-full sm:w-56" aria-label={t("ფილტრი კატეგორიის მიხედვით", "Filter by category")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>{t("ყველა კატეგორია", "All categories")}</SelectItem>
                  {categoryList.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {categoryNames.get(c.id)}
                    </SelectItem>
                  ))}
                  <SelectItem value={NO_CATEGORY}>{t("კატეგორიის გარეშე", "Uncategorized")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {visibleTemplates.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-full pl-5 sm:w-[55%] sm:pl-6">{t("შაბლონი", "Template")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("კატეგორია", "Category")}</TableHead>
                    <TableHead className="hidden lg:table-cell">{t("განახლდა", "Updated")}</TableHead>
                    <TableHead className="w-24 pr-5 text-right sm:pr-6">
                      <span className="sr-only">{t("მოქმედებები", "Actions")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleTemplates.map((tpl) => (
                    <TableRow key={tpl.id}>
                      <TableCell className="max-w-0 pl-5 whitespace-normal sm:pl-6">
                        <p className="truncate font-medium">{localizeTemplate(tpl, lang).title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {localizeTemplate(tpl, lang).description || localizeTemplate(tpl, lang).content.split("\n")[0]}
                        </p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {tpl.category_id && categoryNames.has(tpl.category_id) ? (
                          <Badge variant="secondary">{categoryNames.get(tpl.category_id)}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                        {formatDate(tpl.updated_at)}
                      </TableCell>
                      <TableCell className="pr-5 sm:pr-6">
                        <RowActions
                          label={localizeTemplate(tpl, lang).title}
                          onEdit={() => setTemplateEditor({ open: true, item: tpl })}
                          onDelete={() => setTemplateToDelete(tpl)}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                {t("ამ ფილტრებს შაბლონი არ შეესაბამება.", "No templates match these filters.")}
              </p>
            )}
          </>
        )}
      </AdminCard>

      {/* Categories */}
      <AdminCard
        title={t("კატეგორიები", "Categories")}
        description={t("დააჯგუფეთ შაბლონები დანიშნულების მიხედვით.", "Group templates by purpose.")}
        actions={
          <Button variant="outline" size="sm" onClick={() => setCategoryEditor({ open: true, item: null })}>
            <FolderPlus data-icon="inline-start" />
            {t("დამატება", "Add")}
          </Button>
        }
        className="order-2 min-w-0"
      >
        {categories.isPending ? (
          <ListSkeletonRows rows={5} />
        ) : categories.error ? (
          <ErrorState className="m-4 border-0" error={categories.error} onRetry={() => void categories.refetch()} />
        ) : !categoryList.length ? (
          <EmptyState
            className="m-4"
            icon={Tags}
            title={t("კატეგორიები არ არის", "No categories")}
            description={t(
              "დაამატეთ კატეგორიები, მაგალითად „პირველი კონტაქტი“ ან „განმეორებითი შეტყობინებები“.",
              'Add categories, for example "First contact" or "Follow-up messages".'
            )}
          />
        ) : (
          <ul className="divide-y">
            {categoryList.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5 pr-3 pl-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{categoryNames.get(c.id)}</p>
                  <p className="text-xs text-muted-foreground">
                    {countByCategory.get(c.id) ?? 0} {t("შაბლონი", (countByCategory.get(c.id) ?? 0) === 1 ? "template" : "templates")}
                  </p>
                </div>
                <RowActions
                  label={categoryNames.get(c.id) ?? c.name}
                  onEdit={() => setCategoryEditor({ open: true, item: c })}
                  onDelete={() => setCategoryToDelete(c)}
                />
              </li>
            ))}
          </ul>
        )}
      </AdminCard>

      <CategoryDialog
        state={categoryEditor}
        onClose={() => setCategoryEditor({ open: false })}
        nextSortOrder={nextCategoryOrder}
      />
      <TemplateDialog
        state={templateEditor}
        onClose={() => setTemplateEditor({ open: false })}
        categories={categoryList}
      />

      <ConfirmDialog
        open={Boolean(categoryToDelete)}
        onOpenChange={(open) => !open && setCategoryToDelete(null)}
        title={t(
          `წავშალოთ „${categoryToDelete ? localizeCategory(categoryToDelete, lang).name : ""}“?`,
          `Delete "${categoryToDelete ? localizeCategory(categoryToDelete, lang).name : ""}"?`
        )}
        description={
          deletingCategoryCount
            ? t(
                `ამ კატეგორიის ${deletingCategoryCount} შაბლონი შენარჩუნდება და გადავა „კატეგორიის გარეშე“ ჯგუფში. ამ მოქმედების გაუქმება შეუძლებელია.`,
                `This category's ${deletingCategoryCount} ${deletingCategoryCount === 1 ? "template" : "templates"} will be kept and moved to "Uncategorized". This can't be undone.`
              )
            : t("ეს კატეგორია ცარიელია. ამ მოქმედების გაუქმება შეუძლებელია.", "This category is empty. This can't be undone.")
        }
        confirmLabel={t("კატეგორიის წაშლა", "Delete category")}
        onConfirm={confirmDeleteCategory}
      />
      <ConfirmDialog
        open={Boolean(templateToDelete)}
        onOpenChange={(open) => !open && setTemplateToDelete(null)}
        title={t(
          `წავშალოთ „${templateToDelete ? localizeTemplate(templateToDelete, lang).title : ""}“?`,
          `Delete "${templateToDelete ? localizeTemplate(templateToDelete, lang).title : ""}"?`
        )}
        description={t(
          "თანამშრომლები ამ შეტყობინებას აღარ დაინახავენ. ამ მოქმედების გაუქმება შეუძლებელია.",
          "Staff will no longer see this message. This can't be undone."
        )}
        confirmLabel={t("შაბლონის წაშლა", "Delete template")}
        onConfirm={confirmDeleteTemplate}
      />
    </div>
  )
}
