import { useMemo, useState } from "react"
import { FolderPlus, Loader2, MessageSquarePlus, MessagesSquare, Search, Tags } from "lucide-react"
import { toast } from "sonner"

import { AdminCard, ListSkeletonRows, RowActions, type EditorState } from "@/components/admin/admin-ui"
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
  const item = state.open ? state.item : null
  const [name, setName] = useState("")
  const [sortOrder, setSortOrder] = useState("0")
  const [error, setError] = useState<string>()

  // Reset the form each time the dialog opens (not on background refreshes).
  const [wasOpen, setWasOpen] = useState(false)
  if (state.open !== wasOpen) {
    setWasOpen(state.open)
    if (state.open) {
      setName(item?.name ?? "")
      setSortOrder(String(item?.sort_order ?? nextSortOrder))
      setError(undefined)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError("Give the category a name.")
    if (trimmed.length > 80) return setError("Use 80 characters or fewer.")
    try {
      await save.mutateAsync({
        id: item?.id,
        values: { name: trimmed, sort_order: Number.parseInt(sortOrder, 10) || 0 },
      })
      toast.success(item ? "Category updated" : "Category created")
      onClose()
    } catch (err) {
      toast.error("Couldn't save the category", { description: errorMessage(err) })
    }
  }

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{item ? "Rename category" : "New category"}</DialogTitle>
            <DialogDescription>Categories group templates on the Client Messages page.</DialogDescription>
          </DialogHeader>
          <FormField label="Name" htmlFor="category-name" error={error}>
            <Input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Follow-up Messages"
              maxLength={80}
              autoFocus
              aria-invalid={Boolean(error)}
            />
          </FormField>
          <FormField label="Display order" htmlFor="category-order" hint="Lower numbers appear first.">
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
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? "Save changes" : "Create category"}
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
  const item = state.open ? state.item : null
  const [form, setForm] = useState<TemplateForm>({
    title: "",
    categoryId: NO_CATEGORY,
    description: "",
    content: "",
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
    if (!form.title.trim()) next.title = "Add a title."
    else if (form.title.trim().length > 160) next.title = "Use 160 characters or fewer."
    if (form.description.length > 500) next.description = "Use 500 characters or fewer."
    if (!form.content.trim()) next.content = "Write the message staff will copy."
    else if (form.content.length > 10000) next.content = "Use 10,000 characters or fewer."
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
          sort_order: Number.parseInt(form.sortOrder, 10) || 0,
        },
      })
      toast.success(item ? "Template updated" : "Template created", {
        description: "It's now visible on the Client Messages page.",
      })
      onClose()
    } catch (err) {
      toast.error("Couldn't save the template", { description: errorMessage(err) })
    }
  }

  return (
    <Dialog open={state.open} onOpenChange={(open) => !open && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={handleSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{item ? "Edit template" : "New message template"}</DialogTitle>
            <DialogDescription>
              Staff copy the message exactly as written. Use [brackets] for parts they should personalize.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-5 sm:grid-cols-[1fr_14rem]">
            <FormField label="Title" htmlFor="template-title" error={errors.title}>
              <Input
                id="template-title"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="e.g. First introduction"
                maxLength={160}
                aria-invalid={Boolean(errors.title)}
              />
            </FormField>
            <FormField label="Category" htmlFor="template-category">
              <Select value={form.categoryId} onValueChange={(v) => set("categoryId", v)}>
                <SelectTrigger id="template-category" className="w-full">
                  <SelectValue placeholder="Choose a category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                  <SelectItem value={NO_CATEGORY}>No category</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>

          <FormField
            label="Short description"
            htmlFor="template-description"
            optional
            hint="When should staff use this message?"
            error={errors.description}
          >
            <Input
              id="template-description"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="e.g. Send 3–5 days after the first message"
              maxLength={500}
            />
          </FormField>

          <FormField
            label="Message"
            htmlFor="template-content"
            error={errors.content}
            hint={`${form.content.length.toLocaleString()} / 10,000 characters`}
          >
            <Textarea
              id="template-content"
              value={form.content}
              onChange={(e) => set("content", e.target.value)}
              placeholder={"Hello [Name],\n\n…"}
              className="min-h-64 font-[inherit] leading-relaxed"
              aria-invalid={Boolean(errors.content)}
            />
          </FormField>

          <FormField label="Display order" htmlFor="template-order" hint="Lower numbers appear first.">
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
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" data-icon="inline-start" /> : null}
              {item ? "Save changes" : "Create template"}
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

  const categoryList = useMemo(() => categories.data ?? [], [categories.data])
  const categoryNames = useMemo(
    () => new Map(categoryList.map((c) => [c.id, c.name])),
    [categoryList]
  )
  const countByCategory = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of templates.data ?? []) {
      if (t.category_id) map.set(t.category_id, (map.get(t.category_id) ?? 0) + 1)
    }
    return map
  }, [templates.data])

  const visibleTemplates = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (templates.data ?? []).filter((t) => {
      if (filter === NO_CATEGORY && t.category_id) return false
      if (filter !== ALL && filter !== NO_CATEGORY && t.category_id !== filter) return false
      return !q || `${t.title} ${t.description} ${t.content}`.toLowerCase().includes(q)
    })
  }, [templates.data, filter, query])

  const nextCategoryOrder = categoryList.length
    ? Math.max(...categoryList.map((c) => c.sort_order)) + 1
    : 0

  const confirmDeleteCategory = async () => {
    if (!categoryToDelete) return
    try {
      await deleteCategory.mutateAsync(categoryToDelete.id)
      toast.success(`Deleted “${categoryToDelete.name}”`)
      if (filter === categoryToDelete.id) setFilter(ALL)
    } catch (err) {
      toast.error("Couldn't delete the category", { description: errorMessage(err) })
      throw err
    }
  }

  const confirmDeleteTemplate = async () => {
    if (!templateToDelete) return
    try {
      await deleteTemplate.mutateAsync(templateToDelete.id)
      toast.success(`Deleted “${templateToDelete.title}”`)
    } catch (err) {
      toast.error("Couldn't delete the template", { description: errorMessage(err) })
      throw err
    }
  }

  const deletingCategoryCount = categoryToDelete ? countByCategory.get(categoryToDelete.id) ?? 0 : 0

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_20rem] xl:items-start">
      {/* Templates */}
      <AdminCard
        title="Message templates"
        description="Ready-to-send messages shown on the Client Messages page."
        actions={
          <Button onClick={() => setTemplateEditor({ open: true, item: null })}>
            <MessageSquarePlus data-icon="inline-start" />
            New template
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
            title="No templates yet"
            description="Create the first message your team can copy and send to clients."
            action={
              <Button onClick={() => setTemplateEditor({ open: true, item: null })}>
                <MessageSquarePlus data-icon="inline-start" />
                New template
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
                  placeholder="Search templates…"
                  className="pl-9"
                  aria-label="Search templates"
                />
              </div>
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="w-full sm:w-56" aria-label="Filter by category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All categories</SelectItem>
                  {categoryList.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                  <SelectItem value={NO_CATEGORY}>No category</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {visibleTemplates.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-full pl-5 sm:w-[55%] sm:pl-6">Template</TableHead>
                    <TableHead className="hidden md:table-cell">Category</TableHead>
                    <TableHead className="hidden lg:table-cell">Updated</TableHead>
                    <TableHead className="w-24 pr-5 text-right sm:pr-6">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleTemplates.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="max-w-0 pl-5 whitespace-normal sm:pl-6">
                        <p className="truncate font-medium">{t.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {t.description || t.content.split("\n")[0]}
                        </p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {t.category_id && categoryNames.has(t.category_id) ? (
                          <Badge variant="secondary">{categoryNames.get(t.category_id)}</Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden text-xs text-muted-foreground lg:table-cell">
                        {formatDate(t.updated_at)}
                      </TableCell>
                      <TableCell className="pr-5 sm:pr-6">
                        <RowActions
                          label={t.title}
                          onEdit={() => setTemplateEditor({ open: true, item: t })}
                          onDelete={() => setTemplateToDelete(t)}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                No templates match these filters.
              </p>
            )}
          </>
        )}
      </AdminCard>

      {/* Categories */}
      <AdminCard
        title="Categories"
        description="Group templates by purpose."
        actions={
          <Button variant="outline" size="sm" onClick={() => setCategoryEditor({ open: true, item: null })}>
            <FolderPlus data-icon="inline-start" />
            Add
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
            title="No categories"
            description="Add categories like “Initial Contact” or “Follow-up Messages”."
          />
        ) : (
          <ul className="divide-y">
            {categoryList.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-2.5 pr-3 pl-5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {countByCategory.get(c.id) ?? 0} template{(countByCategory.get(c.id) ?? 0) === 1 ? "" : "s"}
                  </p>
                </div>
                <RowActions
                  label={c.name}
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
        title={`Delete “${categoryToDelete?.name ?? ""}”?`}
        description={
          deletingCategoryCount
            ? `${deletingCategoryCount} template${deletingCategoryCount === 1 ? "" : "s"} in this category will be kept and moved to “Uncategorized”. This can't be undone.`
            : "This category is empty. This can't be undone."
        }
        confirmLabel="Delete category"
        onConfirm={confirmDeleteCategory}
      />
      <ConfirmDialog
        open={Boolean(templateToDelete)}
        onOpenChange={(open) => !open && setTemplateToDelete(null)}
        title={`Delete “${templateToDelete?.title ?? ""}”?`}
        description="Staff will no longer see this message. This can't be undone."
        confirmLabel="Delete template"
        onConfirm={confirmDeleteTemplate}
      />
    </div>
  )
}
