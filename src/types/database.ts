// Types for the LUMEN Supabase schema (supabase/migrations).
// Regenerate with `npx supabase gen types typescript --project-id <id>` if the schema changes.

export type AppRole = "pending" | "intern" | "staff" | "admin"
export type CompanySection = "about" | "mission" | "value" | "service"

type Timestamp = string

export type Profile = {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  role: AppRole
  /** Set by the database when the intern role is assigned; starts the 7-day trial. */
  intern_started_at: Timestamp | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type InternClient = {
  id: string
  intern_id: string
  client_name: string
  contact: string
  note: string
  created_at: Timestamp
}

export type NotificationKind =
  | "intern_reminder"
  | "intern_expired"
  | "intern_decision_needed"
  | "intern_kept"

/** Created by the database (run_intern_automation / decide_intern), never by the app. */
export type AppNotification = {
  id: string
  user_id: string
  kind: NotificationKind
  title: string
  body: string
  /** English versions (migration 20261204000500); empty or missing on older rows. */
  title_en?: string
  body_en?: string
  link: string | null
  dedupe_key: string
  read_at: Timestamp | null
  created_at: Timestamp
}

export type InternTrialStatus = "active" | "qualified" | "not_qualified"

/** Row of the public.intern_overview view (RLS applies: admins see every intern). */
export type InternOverview = {
  intern_id: string
  full_name: string | null
  email: string
  started_at: Timestamp
  ends_at: Timestamp
  day: number
  time_left: string
  client_count: number
  reminders_sent: number
  last_reminder_at: Timestamp | null
  status: InternTrialStatus
}

export type MessageCategory = {
  id: string
  name: string
  name_en: string
  sort_order: number
  created_at: Timestamp
}

export type MessageTemplate = {
  id: string
  category_id: string | null
  title: string
  description: string
  content: string
  title_en: string
  description_en: string
  content_en: string
  sort_order: number
  created_at: Timestamp
  updated_at: Timestamp
}

export type PricingPackage = {
  id: string
  name: string
  description: string
  price: number
  currency: string
  price_label: string
  features: string[]
  page_count: string
  languages: string[]
  additional_services: string[]
  payment_conditions: string
  additional_notes: string
  name_en: string
  description_en: string
  price_label_en: string
  features_en: string[]
  page_count_en: string
  languages_en: string[]
  additional_services_en: string[]
  payment_conditions_en: string
  additional_notes_en: string
  is_featured: boolean
  sort_order: number
  created_at: Timestamp
  updated_at: Timestamp
}

export type PaymentOption = {
  id: string
  title: string
  description: string
  title_en: string
  description_en: string
  sort_order: number
  created_at: Timestamp
  updated_at: Timestamp
}

export type CompanyInfo = {
  id: string
  section: CompanySection
  title: string
  content: string
  title_en: string
  content_en: string
  icon: string | null
  sort_order: number
  created_at: Timestamp
  updated_at: Timestamp
}

/** Insert shape: server-managed columns are optional, everything else as in Row. */
type InsertOf<Row, Required extends keyof Row> = Pick<Row, Required> &
  Partial<Omit<Row, Required>>

type Table<Row, Insert, Update = Partial<Row>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type MessageCategoryInput = InsertOf<MessageCategory, "name">
export type MessageTemplateInput = InsertOf<MessageTemplate, "title" | "content">
export type PricingPackageInput = InsertOf<PricingPackage, "name" | "price">
export type PaymentOptionInput = InsertOf<PaymentOption, "title">
export type CompanyInfoInput = InsertOf<CompanyInfo, "section" | "title">
export type InternClientInput = Pick<InternClient, "client_name"> &
  Partial<Pick<InternClient, "contact" | "note">>

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, never, Partial<Pick<Profile, "full_name" | "role">>>
      message_categories: Table<MessageCategory, MessageCategoryInput>
      message_templates: Table<MessageTemplate, MessageTemplateInput>
      pricing_packages: Table<PricingPackage, PricingPackageInput>
      payment_options: Table<PaymentOption, PaymentOptionInput>
      company_information: Table<CompanyInfo, CompanyInfoInput>
      intern_clients: Table<InternClient, InternClientInput, never>
      notifications: Table<AppNotification, never, Pick<AppNotification, "read_at">>
    }
    Views: {
      intern_overview: { Row: InternOverview; Relationships: [] }
    }
    Functions: {
      is_admin: { Args: never; Returns: boolean }
      is_staff_member: { Args: never; Returns: boolean }
      is_intern: { Args: never; Returns: boolean }
      current_app_role: { Args: never; Returns: AppRole }
      intern_trial_active: { Args: never; Returns: boolean }
      run_intern_automation: { Args: never; Returns: number }
      decide_intern: { Args: { p_intern: string; p_keep: boolean }; Returns: AppRole }
    }
    Enums: { app_role: AppRole }
    CompositeTypes: { [_ in never]: never }
  }
}
