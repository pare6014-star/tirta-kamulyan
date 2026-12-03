import { supabase } from '@/lib/supabase'
import type { AppUser, Profile, Settings, Workspace, WorkspaceMember } from '@/types'

export const INTERNAL_EMAIL_DOMAIN = 'tirta.local'
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,24}$/

const PROFILE_COLUMNS = 'id, username, display_name, must_change_password, created_at, updated_at'
const MEMBERSHIP_COLUMNS = 'workspace_id, user_id, role, active, created_at'
const WORKSPACE_COLUMNS = 'id, name, created_at'
const SETTINGS_COLUMNS =
  'workspace_id, business_name, opening_balance, hourly_rate, timezone, updated_at'

const GENERIC_LOGIN_ERROR = 'Username atau password salah.'
const INACTIVE_MESSAGE = 'Akun dinonaktifkan. Hubungi admin.'

/** Session valid tetapi membership tidak ada/nonaktif. */
export class InactiveAccountError extends Error {
  constructor(message: string = INACTIVE_MESSAGE) {
    super(message)
    this.name = 'InactiveAccountError'
  }
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

/** Email internal tidak pernah ditampilkan atau dikirim ke pengguna. */
export function usernameToEmail(username: string): string {
  return `${normalizeUsername(username)}@${INTERNAL_EMAIL_DOMAIN}`
}

export function isValidUsername(username: string): boolean {
  return USERNAME_PATTERN.test(normalizeUsername(username))
}

function isRateLimitError(message: string): boolean {
  const lower = message.toLowerCase()
  return lower.includes('rate limit') || lower.includes('too many') || lower.includes('security purposes')
}

/**
 * Ambil profil + membership + workspace + settings untuk satu user.
 * Mengembalikan null bila profil/membership/workspace tidak ada.
 * Melempar InactiveAccountError bila membership ada tetapi nonaktif.
 */
export async function fetchAppUser(userId: string): Promise<AppUser | null> {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle<Profile>()

  if (profileError) throw profileError
  if (!profile) return null

  const { data: membership, error: membershipError } = await supabase
    .from('workspace_members')
    .select(MEMBERSHIP_COLUMNS)
    .eq('user_id', userId)
    .maybeSingle<WorkspaceMember>()

  if (membershipError) throw membershipError
  if (!membership) return null
  if (!membership.active) throw new InactiveAccountError()

  const { data: workspace, error: workspaceError } = await supabase
    .from('workspaces')
    .select(WORKSPACE_COLUMNS)
    .eq('id', membership.workspace_id)
    .maybeSingle<Workspace>()

  if (workspaceError) throw workspaceError
  if (!workspace) return null

  const { data: settings, error: settingsError } = await supabase
    .from('settings')
    .select(SETTINGS_COLUMNS)
    .eq('workspace_id', workspace.id)
    .maybeSingle<Settings>()

  return {
    profile,
    membership,
    workspace,
    settings: settingsError ? null : settings,
  }
}

/** Ambil user aktif dari session Supabase. Null bila belum login. */
export async function fetchCurrentUser(): Promise<AppUser | null> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  const userId = data.session?.user?.id
  if (!userId) return null
  return fetchAppUser(userId)
}

/** Login dengan username; mapping ke email internal `<username>@tirta.local`. */
export async function signInWithUsername(username: string, password: string): Promise<AppUser> {
  if (!username.trim() || !password) throw new Error(GENERIC_LOGIN_ERROR)

  const { data, error } = await supabase.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  })

  if (error || !data.user) {
    if (error && isRateLimitError(error.message)) {
      throw new Error('Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.')
    }
    throw new Error(GENERIC_LOGIN_ERROR)
  }

  let user: AppUser | null
  try {
    user = await fetchAppUser(data.user.id)
  } catch (fetchError) {
    await supabase.auth.signOut()
    if (fetchError instanceof InactiveAccountError) throw fetchError
    throw new Error('Gagal memuat akun. Coba lagi.')
  }

  if (!user) {
    await supabase.auth.signOut()
    throw new InactiveAccountError()
  }

  return user
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

/** Ganti password lalu hapus flag must_change_password lewat RPC. */
export async function changePassword(newPassword: string): Promise<void> {
  if (!newPassword) throw new Error('Password baru wajib diisi.')

  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw error

  const { error: rpcError } = await supabase.rpc('complete_password_change')
  if (rpcError) throw rpcError
}

/** Ubah nama tampil sendiri (username tetap immutable). */
export async function updateDisplayName(displayName: string): Promise<Profile> {
  const name = displayName.trim()
  if (!name) throw new Error('Nama tampilan wajib diisi.')

  const { data, error } = await supabase.rpc('update_display_name', {
    p_display_name: name,
  })
  if (error) throw error
  return data as Profile
}

export async function getCurrentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser()
  if (error || !data.user) throw new Error('Sesi berakhir. Silakan login ulang.')
  return data.user.id
}

/**
 * Workspace aktif pemanggil. Satu query ringan ke membership (bukan fetch
 * profil+settings penuh) supaya service transaksi/laporan tidak boros request.
 */
export async function getCurrentWorkspaceId(): Promise<string> {
  const { data: authData, error: authError } = await supabase.auth.getUser()
  if (authError || !authData.user) {
    throw new Error('Sesi berakhir. Silakan login ulang.')
  }

  const { data, error } = await supabase
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', authData.user.id)
    .eq('active', true)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle<{ workspace_id: string }>()

  if (error) throw error
  if (!data) throw new Error('Akun tidak punya akses ke workspace ini.')
  return data.workspace_id
}
