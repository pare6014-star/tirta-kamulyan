/**
 * scripts/bootstrap.ts
 * Bootstrap awal Tirta Kamulyan (bagian 7.6 plan):
 *  - membaca env service role (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY),
 *  - membuat workspace "Tirta Kamulyan" jika belum ada,
 *  - membuat settings + kategori bawaan + 100 spots (seed_workspace, idempotent),
 *  - membuat dua admin dari env (ADMIN1_* / ADMIN2_*),
 *  - idempotent: kalau username sudah ada, lewati,
 *  - TIDAK mencetak password ke log.
 *
 * Jalankan: npx tsx scripts/bootstrap.ts
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const WORKSPACE_NAME = 'Tirta Kamulyan'
const USERNAME_RE = /^[a-z0-9._-]{3,24}$/
const MIN_PASSWORD = 8
const MAX_PASSWORD = 72

// ---------------------------------------------------------------------------
// env loading (tanpa dependency dotenv). Urutan: process.env menang.
// ---------------------------------------------------------------------------
function parseEnvFile(path: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!existsSync(path)) return out
  const raw = readFileSync(path, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    out[key] = value
  }
  return out
}

function loadEnv(): Record<string, string> {
  const root = resolve(process.cwd())
  const fileEnv = {
    ...parseEnvFile(resolve(root, '.env')),
    ...parseEnvFile(resolve(root, '.env.local')),
  }
  // process.env menang.
  const env: Record<string, string> = { ...fileEnv }
  for (const [k, v] of Object.entries(process.env)) {
    if (typeof v === 'string') env[k] = v
  }
  return env
}

function required(env: Record<string, string>, name: string): string {
  const v = env[name]?.trim()
  if (!v) {
    throw new Error(`Missing required env: ${name}`)
  }
  return v
}

function optional(env: Record<string, string>, name: string, fallback: string): string {
  const v = env[name]?.trim()
  return v && v.length > 0 ? v : fallback
}

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

function internalEmail(username: string): string {
  return `${normalizeUsername(username)}@tirta.local`
}

interface AdminSeed {
  username: string
  password: string
  displayName: string
}

function readAdmin(env: Record<string, string>, prefix: 'ADMIN1' | 'ADMIN2'): AdminSeed {
  const username = normalizeUsername(required(env, `${prefix}_USERNAME`))
  const password = env[`${prefix}_PASSWORD`] ?? ''
  const displayName = optional(env, `${prefix}_DISPLAY_NAME`, username)

  if (!USERNAME_RE.test(username)) {
    throw new Error(
      `${prefix}_USERNAME invalid: 3-24 karakter, huruf kecil/angka/titik/garis bawah/strip`,
    )
  }
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    // Jangan mencetak nilai password.
    throw new Error(`${prefix}_PASSWORD invalid: panjang ${MIN_PASSWORD}-${MAX_PASSWORD} karakter`)
  }
  return { username, password, displayName }
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
async function findAuthUserByEmail(admin: SupabaseClient, email: string) {
  const perPage = 1000
  let page = 1
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage })
    if (error) throw new Error(`listUsers failed: ${error.message}`)
    const found = data.users.find((u) => (u.email ?? '').toLowerCase() === email.toLowerCase())
    if (found) return found
    if (data.users.length < perPage) return null
    page += 1
  }
}

async function ensureAdmin(
  admin: SupabaseClient,
  workspaceId: string,
  seed: AdminSeed,
): Promise<'created' | 'skipped'> {
  // Idempotent: kalau username sudah ada, lewati.
  const { data: existingProfile, error: profileErr } = await admin
    .from('profiles')
    .select('id, username')
    .ilike('username', seed.username)
    .maybeSingle()
  if (profileErr) throw new Error(`profile lookup failed: ${profileErr.message}`)
  if (existingProfile) {
    return 'skipped'
  }

  const email = internalEmail(seed.username)

  // Cari auth user yang sudah ada dengan email internal ini.
  let userId: string | null = null
  const existingAuth = await findAuthUserByEmail(admin, email)
  if (existingAuth) {
    userId = existingAuth.id
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: seed.password,
      email_confirm: true,
      user_metadata: { username: seed.username, display_name: seed.displayName },
    })
    if (error || !data.user) {
      // Kemungkinan kalah balapan / email sudah terdaftar -> coba ambil yang ada.
      const again = await findAuthUserByEmail(admin, email)
      if (again) {
        userId = again.id
      } else {
        throw new Error(`createUser failed for ${seed.username}: ${error?.message ?? 'unknown'}`)
      }
    } else {
      userId = data.user.id
    }
  }

  // profiles + membership (idempotent). Jangan menyentuh password.
  const { error: insertProfileErr } = await admin.from('profiles').upsert(
    {
      id: userId,
      username: seed.username,
      display_name: seed.displayName,
      must_change_password: false,
    },
    { onConflict: 'id', ignoreDuplicates: true },
  )
  if (insertProfileErr) {
    // Kalau gagal karena profil sudah ada, lanjut; kalau gagal lain, hapus auth user yang baru dibuat?
    // Tidak ada hard delete user; hanya re-throw.
    throw new Error(`insert profile failed for ${seed.username}: ${insertProfileErr.message}`)
  }

  const { error: memberErr } = await admin.from('workspace_members').upsert(
    { workspace_id: workspaceId, user_id: userId, role: 'admin', active: true },
    { onConflict: 'workspace_id,user_id' },
  )
  if (memberErr) {
    throw new Error(`insert membership failed for ${seed.username}: ${memberErr.message}`)
  }

  return 'created'
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function main(): Promise<void> {
  const env = loadEnv()

  const supabaseUrl = env.SUPABASE_URL?.trim() || env.VITE_SUPABASE_URL?.trim()
  const serviceRoleKey = required(env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl) {
    throw new Error('Missing required env: SUPABASE_URL (atau VITE_SUPABASE_URL)')
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // --- workspace Tirta Kamulyan (buat kalau belum ada) ---
  let workspaceId: string
  const { data: existingWs, error: wsFindErr } = await admin
    .from('workspaces')
    .select('id')
    .eq('name', WORKSPACE_NAME)
    .limit(1)
    .maybeSingle()
  if (wsFindErr) throw new Error(`workspace lookup failed: ${wsFindErr.message}`)

  if (existingWs?.id) {
    workspaceId = existingWs.id
  } else {
    const { data: created, error } = await admin
      .from('workspaces')
      .insert({ name: WORKSPACE_NAME })
      .select('id')
      .single()
    if (error || !created) throw new Error(`create workspace failed: ${error?.message ?? 'unknown'}`)
    workspaceId = created.id
  }

  // --- settings + kategori + 100 spots (idempotent) ---
  const { error: seedErr } = await admin.rpc('seed_workspace', { p_workspace_id: workspaceId })
  if (seedErr) throw new Error(`seed_workspace failed: ${seedErr.message}`)

  // --- dua admin dari env ---
  const admin1 = readAdmin(env, 'ADMIN1')
  const admin2 = readAdmin(env, 'ADMIN2')
  if (admin1.username === admin2.username) {
    throw new Error('ADMIN1_USERNAME dan ADMIN2_USERNAME harus berbeda')
  }

  const r1 = await ensureAdmin(admin, workspaceId, admin1)
  const r2 = await ensureAdmin(admin, workspaceId, admin2)

  // --- ringkasan (TIDAK mencetak password) ---
  console.log('Bootstrap selesai.')
  console.log(`  workspace: ${WORKSPACE_NAME} (${workspaceId})`)
  console.log('  settings + kategori + 100 spots: siap (idempotent)')
  console.log(`  admin1 (${admin1.username}): ${r1}`)
  console.log(`  admin2 (${admin2.username}): ${r2}`)
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err)
  console.error(`Bootstrap gagal: ${message}`)
  process.exitCode = 1
})
