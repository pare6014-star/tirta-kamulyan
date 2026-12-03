/**
 * Autentikasi & otorisasi untuk Vercel API.
 *
 * - Verifikasi JWT access token dengan ANON client (bukan service role).
 * - Cek pemanggil adalah admin AKTIF (membership active + role 'admin').
 * - Service role hanya dipakai di `_lib/supabaseAdmin.ts`, tidak pernah di sini
 *   untuk verifikasi token, dan tidak pernah dikembalikan ke client.
 */
import type { VercelRequest } from '@vercel/node'
import { getSupabaseAdmin, getSupabaseAnon } from './supabaseAdmin'

/** Error HTTP terpetakan ke status + body `{ error, message }`. */
export class ApiError extends Error {
  readonly statusCode: number
  readonly code: string

  constructor(statusCode: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.statusCode = statusCode
    this.code = code
  }
}

export const unauthorized = (message = 'Autentikasi diperlukan.'): ApiError =>
  new ApiError(401, 'unauthorized', message)

export const forbidden = (message = 'Akses ditolak.'): ApiError =>
  new ApiError(403, 'forbidden', message)

export const notFound = (message = 'Tidak ditemukan.'): ApiError =>
  new ApiError(404, 'not_found', message)

export const badRequest = (message: string, code = 'bad_request'): ApiError =>
  new ApiError(400, code, message)

/** Ambil Bearer token dari header Authorization. */
export function getBearerToken(req: VercelRequest): string | null {
  const header = req.headers.authorization
  if (!header || Array.isArray(header)) return null
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  const token = match?.[1]?.trim()
  return token ? token : null
}

/**
 * Verifikasi JWT access token dengan ANON client terhadap Supabase Auth.
 * Mengembalikan user id bila token valid; null bila tidak.
 */
export async function verifyAccessToken(token: string): Promise<{ userId: string } | null> {
  try {
    const anon = getSupabaseAnon()
    const { data, error } = await anon.auth.getUser(token)
    if (error || !data.user) return null
    return { userId: data.user.id }
  } catch {
    return null
  }
}

export interface AdminContext {
  /** user id pemanggil (auth.users.id / profiles.id). */
  userId: string
  /** workspace aktif pemanggil; satu workspace. */
  workspaceId: string
  role: 'admin'
}

/**
 * Wajib Bearer access token valid + pemanggil admin aktif.
 * `userId` terverifikasi; `workspaceId` diambil dari membership admin aktif.
 */
export async function requireAdmin(req: VercelRequest): Promise<AdminContext> {
  const token = getBearerToken(req)
  if (!token) throw unauthorized('Bearer access token diperlukan.')

  const verified = await verifyAccessToken(token)
  if (!verified) throw unauthorized('Token tidak valid atau kedaluwarsa.')

  const admin = getSupabaseAdmin()
  const userId = verified.userId

  // Profil harus ada.
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle<{ id: string }>()

  if (profileError) throw new ApiError(500, 'server_error', 'Gagal memuat profil.')
  if (!profile) throw forbidden('Akun tidak memiliki akses.')

  // Membership admin aktif.
  const { data: memberships, error: membershipError } = await admin
    .from('workspace_members')
    .select('workspace_id, role, active')
    .eq('user_id', userId)
    .eq('active', true)
    .eq('role', 'admin')

  if (membershipError) throw new ApiError(500, 'server_error', 'Gagal memuat membership.')
  const membership = (memberships ?? [])[0] as
    | { workspace_id: string; role: string; active: boolean }
    | undefined
  if (!membership) throw forbidden('Hanya admin aktif yang diizinkan.')

  return { userId, workspaceId: membership.workspace_id, role: 'admin' }
}

/** Alias eksplisit. */
export const requireActiveAdmin = requireAdmin

/**
 * Jumlah admin AKTIF di workspace. Dipakai untuk last admin guard.
 */
export async function countActiveAdmins(workspaceId: string): Promise<number> {
  const admin = getSupabaseAdmin()
  const { count, error } = await admin
    .from('workspace_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('workspace_id', workspaceId)
    .eq('active', true)
    .eq('role', 'admin')

  if (error) throw new ApiError(500, 'server_error', 'Gagal memeriksa jumlah admin.')
  return count ?? 0
}

export interface TargetMember {
  workspace_id: string
  user_id: string
  role: 'admin' | 'staff'
  active: boolean
}

/** Ambil membership target di workspace pemanggil; 404 bila tidak ada. */
export async function requireTargetMember(
  workspaceId: string,
  userId: string,
): Promise<TargetMember> {
  const admin = getSupabaseAdmin()
  const { data, error } = await admin
    .from('workspace_members')
    .select('workspace_id, user_id, role, active')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .maybeSingle<TargetMember>()

  if (error) throw new ApiError(500, 'server_error', 'Gagal memuat target user.')
  if (!data) throw notFound('User tidak ditemukan di workspace ini.')
  return data
}

/**
 * LAST ADMIN GUARD.
 *
 * `currentlyActiveAdmin` = target saat ini admin aktif.
 * `remainsActiveAdminAfter` = setelah aksi target masih admin aktif.
 * `otherActiveAdmins` = jumlah admin aktif lain di workspace (selain target).
 *
 * Tolak bila setelah aksi tidak ada admin aktif tersisa.
 */
export function assertNotLastAdmin(
  currentlyActiveAdmin: boolean,
  remainsActiveAdminAfter: boolean,
  otherActiveAdmins: number,
): void {
  if (currentlyActiveAdmin && !remainsActiveAdminAfter && otherActiveAdmins < 1) {
    throw new ApiError(
      409,
      'last_admin',
      'Tidak bisa menonaktifkan atau menurunkan admin aktif terakhir.',
    )
  }
}

/**
 * Hitung admin aktif lain (selain `excludeUserId`).
 */
export async function countOtherActiveAdmins(
  workspaceId: string,
  excludeUserId: string,
): Promise<number> {
  const admin = getSupabaseAdmin()
  const { count, error } = await admin
    .from('workspace_members')
    .select('user_id', { count: 'exact', head: true })
    .eq('workspace_id', workspaceId)
    .eq('active', true)
    .eq('role', 'admin')
    .neq('user_id', excludeUserId)

  if (error) throw new ApiError(500, 'server_error', 'Gagal memeriksa admin lain.')
  return count ?? 0
}
