import { supabase } from '@/lib/supabase'
import { getCurrentUserId, getCurrentWorkspaceId } from '@/services/authService'
import type {
  Category,
  Profile,
  Spot,
  Ticket,
  Transaction,
  TransactionAudit,
  TransactionType,
} from '@/types'

const TRANSACTION_COLUMNS = [
  'id, workspace_id, type, amount, category_id, date, note, ticket_id, created_by, updated_by, voided_at, voided_by, void_reason, created_at, updated_at',
  'category:categories!transactions_category_id_workspace_id_fkey(id, name, type, code, is_system)',
  'created_by_profile:profiles!transactions_created_by_fkey(id, username, display_name)',
  'updated_by_profile:profiles!transactions_updated_by_fkey(id, username, display_name)',
  'voided_by_profile:profiles!transactions_voided_by_fkey(id, username, display_name)',
  'ticket:tickets!transactions_ticket_id_workspace_id_fkey(id, code, spot_id, customer_name, rate_per_hour, duration_minutes, total_amount, entered_at, exited_at, spot:spots!tickets_spot_id_workspace_id_fkey(id, number))',
].join(', ')

const AUDIT_COLUMNS = [
  'id, workspace_id, transaction_id, action, actor_id, before_data, after_data, created_at',
  'actor_profile:profiles!transaction_audit_actor_id_fkey(id, username, display_name)',
].join(', ')

export interface TransactionTicket extends Pick<
  Ticket,
  'id' | 'code' | 'spot_id' | 'customer_name'
> {
  rate_per_hour?: number | null
  duration_minutes?: number | null
  total_amount?: number | null
  entered_at?: string | null
  exited_at?: string | null
  spot?: Pick<Spot, 'id' | 'number'> | null
}

/** Transaksi dengan relasi untuk daftar, detail, dan ekspor CSV. */
export interface TransactionWithRelations extends Transaction {
  category?: Pick<Category, 'id' | 'name' | 'type' | 'code' | 'is_system'> | null
  created_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  updated_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  voided_by_profile?: Pick<Profile, 'id' | 'username' | 'display_name'> | null
  ticket?: TransactionTicket | null
  spot?: Pick<Spot, 'id' | 'number'> | null
}

export interface TransactionFilters {
  from?: string
  to?: string
  type?: TransactionType | 'all'
  categoryId?: string
  createdBy?: string
  search?: string
  includeVoided?: boolean
  limit?: number
  offset?: number
}

export interface CreateTransactionInput {
  type: TransactionType
  amount: number
  categoryId: string
  date: string
  note?: string
}

export interface UpdateTransactionInput {
  id: string
  type?: TransactionType
  amount?: number
  categoryId?: string
  date?: string
  note?: string
}

export interface VoidTransactionInput {
  id: string
  reason: string
}

function escapeSearch(value: string): string {
  return value.replace(/[,()]/g, ' ').trim()
}

function mapTransaction(row: TransactionWithRelations): TransactionWithRelations {
  const spot = row.ticket?.spot ?? null
  return { ...row, spot }
}

export async function fetchTransactions(
  filters: TransactionFilters = {},
): Promise<TransactionWithRelations[]> {
  let query = supabase
    .from('transactions')
    .select(TRANSACTION_COLUMNS)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (filters.from) query = query.gte('date', filters.from)
  if (filters.to) query = query.lte('date', filters.to)
  if (filters.type && filters.type !== 'all') query = query.eq('type', filters.type)
  if (filters.categoryId) query = query.eq('category_id', filters.categoryId)
  if (filters.createdBy) query = query.eq('created_by', filters.createdBy)
  if (!filters.includeVoided) query = query.is('voided_at', null)

  const search = filters.search ? escapeSearch(filters.search) : ''
  if (search) {
    query = query.or(`note.ilike.%${search}%,void_reason.ilike.%${search}%`)
  }

  if (filters.limit && filters.limit > 0) {
    const offset = Math.max(0, Math.trunc(filters.offset ?? 0))
    query = query.range(offset, offset + Math.trunc(filters.limit) - 1)
  }

  const { data, error } = await query
  if (error) throw error

  return ((data ?? []) as unknown as TransactionWithRelations[]).map(mapTransaction)
}

export async function fetchTransactionById(
  transactionId: string,
): Promise<TransactionWithRelations> {
  const { data, error } = await supabase
    .from('transactions')
    .select(TRANSACTION_COLUMNS)
    .eq('id', transactionId)
    .single<TransactionWithRelations>()

  if (error) throw error
  return mapTransaction(data)
}

export async function fetchTransactionAudit(
  transactionId: string,
): Promise<TransactionAudit[]> {
  const { data, error } = await supabase
    .from('transaction_audit')
    .select(AUDIT_COLUMNS)
    .eq('transaction_id', transactionId)
    .order('created_at', { ascending: false })
    .limit(100)

  if (error) throw error
  return (data ?? []) as unknown as TransactionAudit[]
}

export async function createTransaction(
  input: CreateTransactionInput,
): Promise<TransactionWithRelations> {
  const [userId, workspaceId] = await Promise.all([
    getCurrentUserId(),
    getCurrentWorkspaceId(),
  ])

  const { data, error } = await supabase
    .from('transactions')
    .insert({
      workspace_id: workspaceId,
      type: input.type,
      amount: Math.trunc(input.amount),
      category_id: input.categoryId,
      date: input.date,
      note: (input.note ?? '').trim(),
      ticket_id: null,
      created_by: userId,
      updated_by: userId,
    })
    .select(TRANSACTION_COLUMNS)
    .single<TransactionWithRelations>()

  if (error) throw error
  return mapTransaction(data)
}

export async function updateTransaction(
  input: UpdateTransactionInput,
): Promise<TransactionWithRelations> {
  const patch: Record<string, unknown> = {}
  if (input.type !== undefined) patch.type = input.type
  if (input.amount !== undefined) patch.amount = Math.trunc(input.amount)
  if (input.categoryId !== undefined) patch.category_id = input.categoryId
  if (input.date !== undefined) patch.date = input.date
  if (input.note !== undefined) patch.note = input.note.trim()

  if (Object.keys(patch).length === 0) return fetchTransactionById(input.id)

  const { data, error } = await supabase
    .from('transactions')
    .update(patch)
    .eq('id', input.id)
    .select(TRANSACTION_COLUMNS)
    .single<TransactionWithRelations>()

  if (error) throw error
  return mapTransaction(data)
}

/** Void bukan hapus: mengisi voided_at/voided_by/void_reason dan memicu audit. */
export async function voidTransaction(
  input: VoidTransactionInput,
): Promise<TransactionWithRelations> {
  const reason = input.reason.trim()
  if (reason.length < 5) throw new Error('INVALID_REASON')

  const userId = await getCurrentUserId()
  const { data, error } = await supabase
    .from('transactions')
    .update({
      voided_at: new Date().toISOString(),
      voided_by: userId,
      void_reason: reason,
    })
    .eq('id', input.id)
    .select(TRANSACTION_COLUMNS)
    .single<TransactionWithRelations>()

  if (error) throw error
  return mapTransaction(data)
}
