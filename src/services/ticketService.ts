import { supabase } from '@/lib/supabase'
import { endOfDayISO, startOfDayISO } from '@/lib/date'
import type {
  CancelTicketResult,
  CompleteTicketResult,
  Place,
  Spot,
  SpotStatus,
  Ticket,
  TicketQuote,
  TicketStatus,
} from '@/types'

const TICKET_COLUMNS = [
  'id, workspace_id, spot_id, code, customer_name, rate_per_hour, status, entered_at, exited_at, duration_minutes, billable_hours, total_amount, note, created_by, updated_by, cancelled_by, cancelled_at, cancel_reason, created_at, updated_at',
  'created_by_profile:profiles!tickets_created_by_fkey(id, username, display_name)',
  'updated_by_profile:profiles!tickets_updated_by_fkey(id, username, display_name)',
  'cancelled_by_profile:profiles!tickets_cancelled_by_fkey(id, username, display_name)',
  'spot:spots!tickets_spot_id_workspace_id_fkey(id, number)',
].join(', ')

const SPOT_COLUMNS = 'id, workspace_id, number, active, created_at'

export interface PlaceView extends Place {
  status: SpotStatus
}

export interface TicketHistoryFilters {
  status?: TicketStatus | 'all'
  from?: string
  to?: string
  spotNumber?: number
  search?: string
  limit?: number
}

export interface CreateTicketInput {
  spotId: string
  customerName?: string
  note?: string
}

export interface CompleteTicketInput {
  ticketId: string
  expectedTotal: number
}

export interface CancelTicketInput {
  ticketId: string
  reason: string
}

export interface SetSpotActiveInput {
  spotId: string
  active: boolean
}

export interface UpdateTicketInfoInput {
  ticketId: string
  customerName?: string
  note?: string
}

function asRecord(data: unknown): Record<string, unknown> | null {
  if (!data) return null
  if (Array.isArray(data)) return asRecord(data[0])
  if (typeof data === 'object') return data as Record<string, unknown>
  return null
}

function asId(data: unknown): string | null {
  if (!data) return null
  if (typeof data === 'string') return data
  if (Array.isArray(data)) return asId(data[0])
  const row = asRecord(data)
  if (!row) return null
  for (const key of ['id', 'ticket_id', 'create_ticket', 'quote_ticket']) {
    const value = row[key]
    if (typeof value === 'string') return value
  }
  return null
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  return Number.isFinite(n) ? n : fallback
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value ? value : fallback
}

function escapeSearch(value: string): string {
  return value.replace(/[,()]/g, ' ').trim()
}

export async function fetchPlaces(): Promise<PlaceView[]> {
  const [spotsResult, ticketsResult] = await Promise.all([
    supabase.from('spots').select(SPOT_COLUMNS).order('number', { ascending: true }),
    supabase.from('tickets').select(TICKET_COLUMNS).eq('status', 'active'),
  ])

  if (spotsResult.error) throw spotsResult.error
  if (ticketsResult.error) throw ticketsResult.error

  const spots = (spotsResult.data ?? []) as Spot[]
  const tickets = (ticketsResult.data ?? []) as unknown as Ticket[]
  const ticketBySpot = new Map<string, Ticket>()
  for (const ticket of tickets) ticketBySpot.set(ticket.spot_id, ticket)

  return spots.map((spot) => {
    const ticket = ticketBySpot.get(spot.id) ?? null
    const status: SpotStatus = !spot.active ? 'inactive' : ticket ? 'occupied' : 'empty'
    return { spot, ticket, status }
  })
}

export async function fetchTicketById(ticketId: string): Promise<Ticket> {
  const { data, error } = await supabase
    .from('tickets')
    .select(TICKET_COLUMNS)
    .eq('id', ticketId)
    .single<Ticket>()

  if (error) throw error
  return data
}

export async function fetchTicketHistory(
  filters: TicketHistoryFilters = {},
): Promise<Ticket[]> {
  let query = supabase
    .from('tickets')
    .select(TICKET_COLUMNS)
    .order('entered_at', { ascending: false })

  if (filters.status && filters.status !== 'all') query = query.eq('status', filters.status)
  if (filters.from) query = query.gte('entered_at', startOfDayISO(filters.from))
  if (filters.to) query = query.lte('entered_at', endOfDayISO(filters.to))

  const search = filters.search ? escapeSearch(filters.search) : ''
  if (search) {
    query = query.or(`code.ilike.%${search}%,customer_name.ilike.%${search}%`)
  }
  if (filters.limit && filters.limit > 0) query = query.limit(filters.limit)

  const { data, error } = await query
  if (error) throw error

  const rows = (data ?? []) as unknown as Ticket[]
  if (!filters.spotNumber) return rows
  return rows.filter((ticket) => ticket.spot?.number === filters.spotNumber)
}

export async function createTicket(input: CreateTicketInput): Promise<Ticket> {
  const { data, error } = await supabase.rpc('create_ticket', {
    p_spot_id: input.spotId,
    p_customer_name: (input.customerName ?? '').trim(),
    p_note: (input.note ?? '').trim(),
  })

  if (error) throw error
  const ticketId = asId(data)
  if (!ticketId) throw new Error('Tiket gagal dibuat.')
  return fetchTicketById(ticketId)
}

export async function quoteTicket(ticketId: string): Promise<TicketQuote> {
  const { data, error } = await supabase.rpc('quote_ticket', { p_ticket_id: ticketId })
  if (error) throw error

  const row = asRecord(data)
  if (!row) throw new Error('Gagal menghitung total tiket.')

  return {
    duration_minutes: asNumber(row.duration_minutes),
    billable_hours: asNumber(row.billable_hours, 1),
    total: asNumber(row.total),
    calculated_at: asString(row.calculated_at, new Date().toISOString()),
  }
}

export async function completeTicket(input: CompleteTicketInput): Promise<CompleteTicketResult> {
  const { data, error } = await supabase.rpc('complete_ticket', {
    p_ticket_id: input.ticketId,
    p_expected_total: Math.trunc(input.expectedTotal),
  })

  if (error) throw error

  const raw = asRecord(data) ?? {}
  const ticketId = asString(raw.ticket_id ?? raw.id, input.ticketId)
  const ticket = await fetchTicketById(ticketId)

  let transactionId = asString(raw.transaction_id)
  if (!transactionId) {
    const { data: transaction, error: transactionError } = await supabase
      .from('transactions')
      .select('id')
      .eq('ticket_id', ticketId)
      .maybeSingle<{ id: string }>()
    if (transactionError) throw transactionError
    transactionId = transaction?.id ?? ''
  }

  return {
    ticket_id: ticketId,
    transaction_id: transactionId,
    code: asString(raw.code, ticket.code),
    spot_number: asNumber(raw.spot_number, ticket.spot?.number ?? 0),
    duration_minutes: asNumber(raw.duration_minutes, ticket.duration_minutes ?? 0),
    billable_hours: asNumber(raw.billable_hours, ticket.billable_hours ?? 1),
    total: asNumber(raw.total, ticket.total_amount ?? input.expectedTotal),
    calculated_at: asString(raw.calculated_at, new Date().toISOString()),
  }
}

export async function cancelTicket(input: CancelTicketInput): Promise<CancelTicketResult> {
  const before = await fetchTicketById(input.ticketId)

  const { data, error } = await supabase.rpc('cancel_ticket', {
    p_ticket_id: input.ticketId,
    p_reason: input.reason.trim(),
  })

  if (error) {
    const message = error.message ?? ''
    if (message.includes('CANCEL_REASON_TOO_SHORT')) throw new Error('INVALID_REASON')
    if (message.includes('TICKET_ALREADY_CANCELLED')) throw new Error('TICKET_NOT_ACTIVE')
    throw error
  }

  const row = asRecord(data)
  return {
    ticket_id: input.ticketId,
    status: (asString(row?.status, 'cancelled') as TicketStatus),
    transaction_voided: before.status === 'completed',
  }
}

export async function setSpotActive(input: SetSpotActiveInput): Promise<void> {
  const { error } = await supabase.rpc('set_spot_active', {
    p_spot_id: input.spotId,
    p_active: input.active,
  })
  if (error) {
    if ((error.message ?? '').includes('SPOT_HAS_ACTIVE_TICKET')) {
      throw new Error('SPOT_STILL_OCCUPIED')
    }
    throw error
  }
}

export async function updateTicketInfo(input: UpdateTicketInfoInput): Promise<Ticket> {
  const { error } = await supabase.rpc('update_ticket_info', {
    p_ticket_id: input.ticketId,
    p_customer_name: (input.customerName ?? '').trim(),
    p_note: (input.note ?? '').trim(),
  })
  if (error) throw error
  return fetchTicketById(input.ticketId)
}
