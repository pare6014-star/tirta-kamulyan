import { supabase } from '@/lib/supabase'
import { getCurrentWorkspaceId } from '@/services/authService'
import type { Category, Settings, TransactionType } from '@/types'

const SETTINGS_COLUMNS =
  'workspace_id, business_name, opening_balance, hourly_rate, timezone, updated_at'
const CATEGORY_COLUMNS = 'id, workspace_id, code, name, type, is_system, archived_at, created_at'

async function resolveWorkspaceId(explicit?: string): Promise<string> {
  if (explicit) return explicit
  return getCurrentWorkspaceId()
}

export async function fetchSettings(): Promise<Settings> {
  const { data, error } = await supabase
    .from('settings')
    .select(SETTINGS_COLUMNS)
    .limit(1)
    .maybeSingle<Settings>()

  if (error) throw error
  if (!data) throw new Error('Pengaturan usaha belum tersedia.')
  return data
}

export interface UpdateSettingsInput {
  workspaceId?: string
  businessName?: string
  openingBalance?: number
  hourlyRate?: number
}

export async function updateSettings(input: UpdateSettingsInput): Promise<Settings> {
  const patch: Record<string, unknown> = {}
  if (input.businessName !== undefined) patch.business_name = input.businessName.trim()
  if (input.openingBalance !== undefined) patch.opening_balance = Math.trunc(input.openingBalance)
  if (input.hourlyRate !== undefined) patch.hourly_rate = Math.trunc(input.hourlyRate)

  if (Object.keys(patch).length === 0) return fetchSettings()

  const workspaceId = await resolveWorkspaceId(input.workspaceId)
  const { data, error } = await supabase
    .from('settings')
    .update(patch)
    .eq('workspace_id', workspaceId)
    .select(SETTINGS_COLUMNS)
    .single<Settings>()

  if (error) throw error
  return data
}

function normalizeCategoryError(error: { message?: string }): never {
  const message = error.message ?? ''
  if (message.includes('LAST_ACTIVE_CATEGORY')) throw new Error('LAST_CATEGORY')
  if (message.includes('SYSTEM_CATEGORY_IMMUTABLE')) throw new Error('SYSTEM_CATEGORY')
  throw error
}

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select(CATEGORY_COLUMNS)
    .order('type', { ascending: true })
    .order('name', { ascending: true })

  if (error) throw error
  return (data ?? []) as Category[]
}

export interface CreateCategoryInput {
  name: string
  type: TransactionType
  workspaceId?: string
}

export async function createCategory(input: CreateCategoryInput): Promise<Category> {
  const name = input.name.trim()
  if (!name) throw new Error('Nama kategori wajib diisi.')

  const workspaceId = await resolveWorkspaceId(input.workspaceId)
  const { data, error } = await supabase
    .from('categories')
    .insert({
      workspace_id: workspaceId,
      name,
      type: input.type,
      code: null,
      is_system: false,
    })
    .select(CATEGORY_COLUMNS)
    .single<Category>()

  if (error) throw error
  return data
}

export interface UpdateCategoryInput {
  name: string
}

export async function updateCategory(
  categoryId: string,
  input: UpdateCategoryInput,
): Promise<Category> {
  const name = input.name.trim()
  if (!name) throw new Error('Nama kategori wajib diisi.')

  const { data, error } = await supabase
    .from('categories')
    .update({ name })
    .eq('id', categoryId)
    .select(CATEGORY_COLUMNS)
    .single<Category>()

  if (error) normalizeCategoryError(error)
  return data
}

export async function archiveCategory(categoryId: string): Promise<Category> {
  const { data, error } = await supabase.rpc('archive_category', {
    p_category_id: categoryId,
  })

  if (error) normalizeCategoryError(error)
  return data as Category
}

export async function restoreCategory(categoryId: string): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .update({ archived_at: null })
    .eq('id', categoryId)
    .select(CATEGORY_COLUMNS)
    .single<Category>()

  if (error) normalizeCategoryError(error)
  return data
}
