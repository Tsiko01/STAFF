// Types for the LUMEN Supabase schema (supabase/migrations).
// Regenerate with `npx supabase gen types typescript --project-id <id>` if the schema changes.

export type AppRole = "pending" | "staff" | "admin"
export type CompanySection = "about" | "mission" | "value" | "service"

type Timestamp = string

export type Profile = {
  id: string
  email: string
  full_name: string | null
  avatar_url: string | null
  role: AppRole
  created_at: Timestamp
  updated_at: Timestamp
}

export type MessageCategory = {
  id: string
  name: string
  sort_order: number
  created_at: Timestamp
}

export type MessageTemplate = {
  id: string
  category_id: string | null
  title: string
  description: string
  content: string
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
  is_featured: boolean
  sort_order: number
  created_at: Timestamp
  updated_at: Timestamp
}

export type PaymentOption = {
  id: string
  title: string
  description: string
  sort_order: number
  created_at: Timestamp
  updated_at: Timestamp
}

export type CompanyInfo = {
  id: string
  section: CompanySection
  title: string
  content: string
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

export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, never, Partial<Pick<Profile, "full_name" | "role">>>
      message_categories: Table<MessageCategory, MessageCategoryInput>
      message_templates: Table<MessageTemplate, MessageTemplateInput>
      pricing_packages: Table<PricingPackage, PricingPackageInput>
      payment_options: Table<PaymentOption, PaymentOptionInput>
      company_information: Table<CompanyInfo, CompanyInfoInput>
    }
    Views: { [_ in never]: never }
    Functions: {
      is_admin: { Args: never; Returns: boolean }
      is_staff_member: { Args: never; Returns: boolean }
      current_app_role: { Args: never; Returns: AppRole }
    }
    Enums: { app_role: AppRole }
    CompositeTypes: { [_ in never]: never }
  }
}
