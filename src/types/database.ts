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
  /** Set by the database when the intern role is assigned; starts the internship trial. */
  intern_started_at: Timestamp | null
  /** Set when an admin deleted the member: the sign-in is gone, the record and its history stay. */
  deleted_at?: Timestamp | null
  deleted_by?: string | null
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
  | "client_submitted"
  | "client_approved"
  | "client_rejected"

/** Created by the database (automation, decisions, client reviews), never by the app. */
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
  /** Client submissions still waiting for verification (migration 20261204000700). */
  pending_clients?: number
}

export type SubmissionStatus = "pending" | "approved" | "rejected"

/** A client an employee or intern registered (public.client_submissions). */
export type ClientSubmission = {
  id: string
  employee_id: string
  client_name: string
  client_phone: string
  /** Digits of client_phone, set by the database. */
  phone_normalized: string
  service: string
  /** YYYY-MM-DD: the day the client was referred. */
  referral_date: string
  notes: string
  status: SubmissionStatus
  rejection_reason: string | null
  reviewed_by: string | null
  reviewed_at: Timestamp | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type ClientSubmissionInput = Pick<ClientSubmission, "client_name" | "client_phone" | "referral_date"> &
  Partial<Pick<ClientSubmission, "service" | "notes">>

/** Row of public.employee_performance (RLS: admins see everyone, others only themselves). */
export type EmployeePerformance = {
  employee_id: string
  full_name: string | null
  email: string
  avatar_url: string | null
  role: AppRole
  total_submissions: number
  approved: number
  pending: number
  rejected: number
  approved_today: number
  approved_this_week: number
  approved_this_month: number
  submitted_this_month: number
  /** Percent of reviewed submissions; null when nothing has been reviewed. */
  approval_rate: number | null
  rejection_rate: number | null
  last_submitted_at: Timestamp | null
  last_approved_at: Timestamp | null
}

export type EmailType =
  | "intern_daily"
  | "intern_approved"
  | "intern_rejected"
  | "intern_awaiting_decision"
  | "employee_monthly_reminder"
  | "employee_target_met"
export type EmailStatus = "pending" | "processing" | "sent" | "failed" | "skipped"

/** Automated email: outbox + delivery log (public.email_notifications, written only by the server). */
export type EmailNotification = {
  id: string
  /** Recipient. */
  user_id: string
  recipient_email: string
  email_type: EmailType
  idempotency_key: string
  /** internships.id or employee_monthly_performance.id the email is about. */
  related_id: string | null
  subject: string
  body: string
  details: { heading?: string; facts?: [string, string][] } & Record<string, unknown>
  status: EmailStatus
  /** Delivery attempts made so far. */
  retry_count: number
  max_attempts: number
  /** Next automatic retry of a failed email; null = none planned. */
  next_attempt_at: Timestamp | null
  scheduled_at: Timestamp
  /** Not sent after this (out of date). */
  expires_at: Timestamp
  sent_at: Timestamp | null
  error_message: string | null
  provider_message_id: string | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type InternshipRecordStatus = "active" | "awaiting_decision" | "approved" | "rejected" | "cancelled"

/** One internship (public.internships): the history of every trial, kept forever. */
export type Internship = {
  id: string
  user_id: string
  started_at: Timestamp
  duration_days: number
  ends_at: Timestamp
  status: InternshipRecordStatus
  decision: "approved" | "rejected" | null
  decided_by: string | null
  decided_at: Timestamp | null
  decision_note: string | null
  awaiting_since: Timestamp | null
  reminders_sent: number
  last_reminder_at: Timestamp | null
  next_reminder_at: Timestamp | null
  created_at: Timestamp
  updated_at: Timestamp
}

export type MonthlyTargetStatus = "in_progress" | "achieved" | "missed"

/** One employee, one calendar month (public.employee_monthly_performance). */
export type EmployeeMonthlyPerformance = {
  id: string
  employee_id: string
  year: number
  month: number
  /** YYYY-MM-01 */
  month_start: string
  target: number
  qualified_clients: number
  remaining_clients: number
  status: MonthlyTargetStatus
  target_met_at: Timestamp | null
  tracking_started_at: Timestamp
  reminders_sent: number
  last_reminder_at: Timestamp | null
  next_reminder_at: Timestamp | null
  created_at: Timestamp
  updated_at: Timestamp
}

/** One month of public.email_delivery_series() (admins only). */
export type EmailDeliveryPoint = {
  month_start: string
  sent: number
  failed: number
  pending: number
  skipped: number
}

export type SeriesGranularity = "day" | "week" | "month"

/** One bucket of public.client_submission_series(). */
export type SeriesPoint = {
  /** YYYY-MM-DD: first day of the bucket. */
  bucket_start: string
  approved: number
  pending: number
  rejected: number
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

/** A partner ad that admins can switch on or off (table `site_ads`). */
export type SiteAd = {
  id: string
  enabled: boolean
  updated_at: string
  updated_by: string | null
}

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
      client_submissions: Table<ClientSubmission, ClientSubmissionInput, never>
      site_ads: Table<SiteAd, never, Pick<SiteAd, "enabled">>
      email_notifications: Table<EmailNotification, never, never>
      internships: Table<Internship, never, never>
      employee_monthly_performance: Table<EmployeeMonthlyPerformance, never, never>
    }
    Views: {
      intern_overview: { Row: InternOverview; Relationships: [] }
      employee_performance: { Row: EmployeePerformance; Relationships: [] }
    }
    Functions: {
      is_admin: { Args: never; Returns: boolean }
      is_staff_member: { Args: never; Returns: boolean }
      is_intern: { Args: never; Returns: boolean }
      current_app_role: { Args: never; Returns: AppRole }
      intern_trial_active: { Args: never; Returns: boolean }
      run_intern_automation: { Args: never; Returns: number }
      decide_intern: { Args: { p_intern: string; p_keep: boolean }; Returns: AppRole }
      lumen_today: { Args: never; Returns: string }
      can_submit_clients: { Args: never; Returns: boolean }
      employee_monthly_target: { Args: never; Returns: number }
      delete_member: { Args: { p_user: string }; Returns: undefined }
      retry_email_notifications: { Args: { p_id?: string | null }; Returns: number }
      email_delivery_series: { Args: { p_months: number }; Returns: EmailDeliveryPoint[] }
      review_client_submission: {
        Args: { p_submission: string; p_approve: boolean; p_reason?: string | null }
        Returns: ClientSubmission
      }
      client_submission_series: {
        Args: { p_employee: string | null; p_granularity: SeriesGranularity; p_points: number }
        Returns: SeriesPoint[]
      }
    }
    Enums: { app_role: AppRole }
    CompositeTypes: { [_ in never]: never }
  }
}
