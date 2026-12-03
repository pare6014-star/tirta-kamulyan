export type Role = 'admin' | 'staff'
export type TicketStatus = 'active' | 'completed' | 'cancelled'
export type TransactionType = 'in' | 'out'
export type SpotStatus = 'empty' | 'occupied' | 'inactive'

export interface Workspace {
  id: string
  name: string
  created_at: string
}

export interface Profile {
  id: string
  username: string
  display_name: string
  must_change_password: boolean
  created_at: string
  updated_at: string
}

export interface WorkspaceMember {
  workspace_id: string
  user_id: string
  role: Role
  active: boolean
  created_at: string
  profile?: Profile | null
}

export interface Settings {
  workspace_id: string
  business_name: string
  opening_balance: number
  hourly_rate: number
  timezone: string
  updated_at: string
}

export interface Category {
  id: string
  workspace_id: string
  code: string | null
  name: string
  type: TransactionType
  is_system: boolean
  archived_at: string | null
  created_at: string
}

export interface Spot {
  id: string
  workspace_id: string
  number: number
  active: boolean
  created_at: string
}

export interface Place {
  spot: Spot
  ticket: Ticket | null
  status: SpotStatus
}

export interface Ticket {
  id: string
  workspace_id: string
  spot_id: string
  code: string
  customer_name: string
  rate_per_hour: number
  status: TicketStatus
  entered_at: string
  exited_at: string | null
  duration_minutes: number | null
  billable_hours: number | null
  total_amount: number | null
  note: string
  created_by: string
  updated_by: string
  cancelled_by: string | null
  cancelled_at: string | null
  cancel_reason: string | null
  created_at: string
  updated_at: string
  created_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  updated_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  cancelled_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  spot?: Pick<Spot, 'id' | 'number'> | null
}

export interface Transaction {
  id: string
  workspace_id: string
  type: TransactionType
  amount: number
  category_id: string
  date: string
  note: string
  ticket_id: string | null
  created_by: string
  updated_by: string
  voided_at: string | null
  voided_by: string | null
  void_reason: string | null
  created_at: string
  updated_at: string
  category?: Pick<Category, 'id' | 'name' | 'type' | 'code' | 'is_system'> | null
  created_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  updated_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  voided_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  ticket?: Pick<Ticket, 'id' | 'code' | 'spot_id' | 'customer_name'> | null
  spot?: Pick<Spot, 'id' | 'number'> | null
}

export type TransactionAuditAction = 'insert' | 'update' | 'void'
export interface TransactionAudit {
  id: number
  workspace_id: string
  transaction_id: string
  action: TransactionAuditAction
  actor_id: string
  before_data: unknown | null
  after_data: unknown | null
  created_at: string
  actor_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
}

export interface PeriodSummary {
  total_in: number
  total_out: number
  profit: number
  ticket_revenue: number
  ticket_count: number
}

export interface Balance {
  opening_balance: number
  total_in: number
  total_out: number
  balance: number
}

export interface DailyReportRow {
  date: string
  ticket_revenue: number
  warung_revenue: number
  other_revenue: number
  total_in: number
  total_out: number
  profit: number
  ticket_count: number
}

export interface MonthlyReportRow {
  month: number
  total_in: number
  total_out: number
  profit: number
  ticket_count: number
  avg_ticket: number
}

export interface CategoryReportRow {
  category_id: string
  name: string
  type: TransactionType
  is_system: boolean
  total: number
  count: number
}

export interface TicketReportRow {
  date: string
  ticket_count: number
  revenue: number
  avg_duration_minutes: number
  avg_ticket: number
}

export interface TicketQuote {
  duration_minutes: number
  billable_hours: number
  total: number
  calculated_at: string
}

export interface CompleteTicketResult {
  ticket_id: string
  transaction_id: string
  code: string
  spot_number: number
  duration_minutes: number
  billable_hours: number
  total: number
  calculated_at: string
}

export interface CancelTicketResult {
  ticket_id: string
  status: TicketStatus
  transaction_voided: boolean
}

export interface AppUser {
  profile: Profile
  membership: WorkspaceMember
  workspace: Workspace
  settings: Settings | null
}
