/**
 * Supabase admin (service role) wiring for Vercel serverless functions.
 *
 * SECURITY:
 * - The service role key is read ONLY on the server, from
 *   `SUPABASE_SERVICE_ROLE_KEY`. It is never exposed to the client, never
 *   prefixed with `VITE_`, never returned in any response, and never logged.
 * - This module must only ever be imported from `api/`. Never import it from
 *   `src/` (frontend) code.
 * - We do not rely on `set search_path`; all table references are schema
 *   qualified (`public.*`) where relevant.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/** Domain internal untuk email auth `<username>@tirta.local`. Tidak pernah dikirim ke user. */
export const INTERNAL_EMAIL_DOMAIN = 'tirta.local'

/**
 * `ban_duration` untuk menonaktifkan user secara permanen sampai di-enable.
 * GoTrue memakai durasi Go (`time.ParseDuration`); `none` menghapus ban.
 * 100 tahun = admin ban "selamanya" sampai `enable`.
 */
export const INDEFINITE_BAN_DURATION = '876000h'
export const NO_BAN = 'none'

let adminClient: SupabaseClient | null = null
let anonClient: SupabaseClient | null = null

/** Baca env tanpa pernah mencetak value. */
function readEnv(name: string): string {
  const value = process.env[name]
  if (!value || value.trim() === '') {
    throw new Error(`Environment variable ${name} belum diset.`)
  }
  return value
}

/** URL Supabase. Server-only; `SUPABASE_URL`, fallback `VITE_SUPABASE_URL`. */
export function getSupabaseUrl(): string {
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL
  if (!url || url.trim() === '') {
    throw new Error('Environment variable SUPABASE_URL belum diset.')
  }
  return url.replace(/\/+$/, '')
}

/** Anon key (publik). Bukan secret; hanya untuk membuat anon client verifikasi JWT. */
export function getSupabaseAnonKey(): string {
  const key = process.env.SUPABASE_ANON_KEY ?? process.env.VITE_SUPABASE_ANON_KEY
  if (!key || key.trim() === '') {
    throw new Error('Environment variable SUPABASE_ANON_KEY (atau VITE_SUPABASE_ANON_KEY) belum diset.')
  }
  return key
}

/** Service role key. SERVER ONLY. Jangan di-log, dikembalikan, atau di-`VITE_`. */
function getServiceRoleKey(): string {
  // readEnv memastikan ada; tidak pernah mencetak nilainya.
  return readEnv('SUPABASE_SERVICE_ROLE_KEY')
}

const SERVER_AUTH_OPTIONS = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
} as const

/**
 * Supabase admin client dengan service role. Bypass RLS. Server-only.
 * Service role key TIDAK pernah disertakan di response API.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (adminClient) return adminClient
  adminClient = createClient(getSupabaseUrl(), getServiceRoleKey(), SERVER_AUTH_OPTIONS)
  return adminClient
}

/**
 * Anon client untuk verifikasi JWT pengguna (`auth.getUser(token)`).
 * TIDAK memakai service role. Lihat `verifyAccessToken` di `_lib/auth.ts`.
 */
export function getSupabaseAnon(): SupabaseClient {
  if (anonClient) return anonClient
  anonClient = createClient(getSupabaseUrl(), getSupabaseAnonKey(), SERVER_AUTH_OPTIONS)
  return anonClient
}

/** Email internal auth. `username` diasumsikan sudah dinormalisasi. */
export function usernameToEmail(username: string): string {
  return `${username}@${INTERNAL_EMAIL_DOMAIN}`
}

/**
 * Sign out SEMUA session seorang user (scope `global`).
 *
 * Supabase GoTrue merevoke semua session (`models.Logout`) via
 * `POST /auth/v1/logout?scope=global`, tetapi endpoint itu membutuhkan JWT
 * *milik user target* — tidak ada admin revoke-by-user-id. Karena itu kita
 * membuat session sementara untuk user target secara aman di server:
 *
 *   1. `auth.admin.generateLink({ type: 'magiclink', email })` (tidak mengirim email),
 *   2. verifikasi `hashed_token` via `auth.verifyOtp` untuk mendapatkan
 *      access token session sementara (tidak disimpan / persistSession=false),
 *   3. `auth.admin.signOut(accessToken, 'global')` merevoke semua session
 *      termasuk session sementara ini.
 *
 * Tidak mengembalikan atau melakukan logging pada token apa pun.
 * Melempar error bila revocation gagal.
 */
export async function signOutAllSessions(userId: string): Promise<void> {
  const admin = getSupabaseAdmin()

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(userId)
  if (userError || !userData.user?.email) {
    throw new Error('Gagal mencari user untuk sign out semua session.')
  }
  const email = userData.user.email

  // 1. Buat magiclink sementara (server-side; tidak mengirim email).
  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  })
  const tokenHash = linkData?.properties?.hashed_token
  if (linkError || !tokenHash) {
    throw new Error('Gagal menyiapkan revocation session.')
  }

  // 2. Tukar hashed_token menjadi access token session sementara.
  //    PENTING: pakai client TERPISAH (throwaway, persistSession=false) agar
  //    session sementara ini TIDAK menggantikan service-role pada `admin`
  //    (`admin.from(...)` tetap memakai service role; `_getSessionToken` kosong).
  const tmp = createClient(getSupabaseUrl(), getSupabaseAnonKey(), SERVER_AUTH_OPTIONS)
  const { data: verifyData, error: verifyError } = await tmp.auth.verifyOtp({
    token_hash: tokenHash,
    type: 'magiclink',
  })
  const accessToken = verifyData.session?.access_token
  if (verifyError || !accessToken) {
    throw new Error('Gagal membuat session sementara untuk revocation.')
  }

  // 3. Sign out global: revoke SEMUA session user (termasuk yang sementara).
  //    `auth.admin.*` memakai service role; `jwt` diarahkan ke session target.
  const { error: signOutError } = await admin.auth.admin.signOut(accessToken, 'global')
  if (signOutError) {
    throw new Error('Gagal sign out semua session.')
  }
}

/** Ban auth user selama `duration` (GoTrue `ban_duration`). */
export async function banUser(userId: string, duration: string): Promise<void> {
  const admin = getSupabaseAdmin()
  const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: duration })
  if (error) throw new Error('Gagal memperbarui status ban user.')
}

/** Set password sementara + (GoTrue) revoke semua session. */
export async function setUserPassword(userId: string, password: string): Promise<void> {
  const admin = getSupabaseAdmin()
  const { error } = await admin.auth.admin.updateUserById(userId, { password })
  if (error) throw new Error('Gagal mereset password.')
}
