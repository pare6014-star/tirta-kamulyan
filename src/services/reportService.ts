import { supabase } from '@/lib/supabase'
import { toISODate } from '@/lib/date'
import type {
  Balance,
  CategoryReportRow,
  DailyReportRow,
  MonthlyReportRow,
  PeriodSummary,
  TicketReportRow,
  TransactionType,
} from '@/types'

export interface DateRange {
  from: string
  to: string
}

/** Baris detail dari RPC get_ticket_report (dipakai untuk tabel/CSV riwayat tiket). */
export interface TicketReportDetailRow {
  ticket_id: string
  code: string
  spot_number: number
  customer_name: string
  entered_at: string
  exited_at: string | null
  duration_minutes: number | null
  billable_hours: number | null
  rate_per_hour: number
  total_amount: number | null
  status: string
  created_by: string
  created_by_name: string | null
  note: string
  cancel_reason: string | null
}

function firstRow(data: unknown): Record<string, unknown> | null {
  if (!data) return null
  if (Array.isArray(data)) return firstRow(data[0])
  if (typeof data === 'object') return data as Record<string, unknown>
  return null
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

function asText(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value ? value : fallback
}

function mapSummary(row: Record<string, unknown>): PeriodSummary {
  return {
    total_in: asNumber(row.total_in),
    total_out: asNumber(row.total_out),
    profit: asNumber(row.profit),
    ticket_revenue: asNumber(row.ticket_revenue),
    ticket_count: asNumber(row.ticket_count),
  }
}

// Catatan kontrak: fungsi laporan menurunkan workspace dari auth.uid(),
// jadi tidak menerima p_workspace_id.
export async function fetchBalance(): Promise<Balance> {
  const { data, error } = await supabase.rpc('get_balance')
  if (error) throw error

  const row = firstRow(data)
  if (!row) throw new Error('Saldo tidak tersedia.')
  return {
    opening_balance: asNumber(row.opening_balance),
    total_in: asNumber(row.total_in),
    total_out: asNumber(row.total_out),
    balance: asNumber(row.balance),
  }
}

export async function fetchPeriodSummary(range: DateRange): Promise<PeriodSummary> {
  const { data, error } = await supabase.rpc('get_period_summary', {
    p_from: range.from,
    p_to: range.to,
  })
  if (error) throw error

  const row = firstRow(data)
  if (!row) throw new Error('Ringkasan periode tidak tersedia.')
  return mapSummary(row)
}

export async function fetchDailyReport(range: DateRange): Promise<DailyReportRow[]> {
  const { data, error } = await supabase.rpc('get_daily_report', {
    p_from: range.from,
    p_to: range.to,
  })
  if (error) throw error

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    date: asText(row.date),
    ticket_revenue: asNumber(row.ticket_revenue),
    warung_revenue: asNumber(row.warung_revenue),
    other_revenue: asNumber(row.other_revenue),
    total_in: asNumber(row.total_in),
    total_out: asNumber(row.total_out),
    profit: asNumber(row.profit),
    ticket_count: asNumber(row.ticket_count),
  }))
}

export async function fetchMonthlyReport(year: number): Promise<MonthlyReportRow[]> {
  const { data, error } = await supabase.rpc('get_monthly_report', {
    p_year: Math.trunc(year),
  })
  if (error) throw error

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    month: asNumber(row.month),
    total_in: asNumber(row.total_in),
    total_out: asNumber(row.total_out),
    profit: asNumber(row.profit),
    ticket_count: asNumber(row.ticket_count),
    avg_ticket: asNumber(row.avg_ticket),
  }))
}

/** get_category_report: category_id, category_code, category_name, type, total_amount, transaction_count. */
export async function fetchCategoryReport(range: DateRange): Promise<CategoryReportRow[]> {
  const { data, error } = await supabase.rpc('get_category_report', {
    p_from: range.from,
    p_to: range.to,
  })
  if (error) throw error

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    category_id: asText(row.category_id),
    name: asText(row.category_name, 'Tanpa kategori'),
    type: (asText(row.type, 'in') as TransactionType),
    is_system: asText(row.category_code) === 'ticket_income',
    total: asNumber(row.total_amount),
    count: asNumber(row.transaction_count),
  }))
}

/** Detail riwayat tiket (satu baris per tiket) untuk tabel/CSV. */
export async function fetchTicketReportRows(
  range: DateRange,
): Promise<TicketReportDetailRow[]> {
  const { data, error } = await supabase.rpc('get_ticket_report', {
    p_from: range.from,
    p_to: range.to,
  })
  if (error) throw error

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    ticket_id: asText(row.ticket_id),
    code: asText(row.code),
    spot_number: asNumber(row.spot_number),
    customer_name: asText(row.customer_name),
    entered_at: asText(row.entered_at),
    exited_at: typeof row.exited_at === 'string' ? row.exited_at : null,
    duration_minutes: row.duration_minutes == null ? null : asNumber(row.duration_minutes),
    billable_hours: row.billable_hours == null ? null : asNumber(row.billable_hours),
    rate_per_hour: asNumber(row.rate_per_hour),
    total_amount: row.total_amount == null ? null : asNumber(row.total_amount),
    status: asText(row.status, 'active'),
    created_by: asText(row.created_by),
    created_by_name: typeof row.created_by_name === 'string' ? row.created_by_name : null,
    note: asText(row.note),
    cancel_reason: typeof row.cancel_reason === 'string' ? row.cancel_reason : null,
  }))
}

/** Agregat harian tiket selesai, dipakai kartu/grafik tab Tiket. */
export async function fetchTicketReport(range: DateRange): Promise<TicketReportRow[]> {
  const rows = await fetchTicketReportRows(range)
  const groups = new Map<
    string,
    { ticket_count: number; revenue: number; durationTotal: number }
  >()

  for (const row of rows) {
    if (row.status !== 'completed' || !row.exited_at) continue
    const date = toISODate(new Date(row.exited_at))
    const current = groups.get(date) ?? { ticket_count: 0, revenue: 0, durationTotal: 0 }
    current.ticket_count += 1
    current.revenue += row.total_amount ?? 0
    current.durationTotal += row.duration_minutes ?? 0
    groups.set(date, current)
  }

  return Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({
      date,
      ticket_count: value.ticket_count,
      revenue: value.revenue,
      avg_duration_minutes:
        value.ticket_count > 0 ? Math.round(value.durationTotal / value.ticket_count) : 0,
      avg_ticket:
        value.ticket_count > 0 ? Math.round(value.revenue / value.ticket_count) : 0,
    }))
}
