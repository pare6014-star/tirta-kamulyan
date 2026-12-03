/**
 * scripts/test-rls.ts
 * RLS test 4 akun (bagian 11.4 plan):
 *  - Admin A, Admin B, Staff C, Outsider D (tanpa membership).
 * Membuat workspace + user sementara, menjalankan assertion, lalu membersihkan.
 * Membutuhkan env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, anon key.
 * Jalankan: npx tsx scripts/test-rls.ts
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// ---------------------------------------------------------------------------
// env
// ---------------------------------------------------------------------------
function parseEnvFile(path: string): Record<string, string> {
  const out: Record<string, string> = {}
  if (!existsSync(path)) return out
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const eq = t.indexOf('=')
    if (eq === -1) continue
    let v = t.slice(eq + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    out[t.slice(0, eq).trim()] = v
  }
  return out
}

function loadEnv(): Record<string, string> {
  const root = resolve(process.cwd())
  const env = { ...parseEnvFile(resolve(root, '.env')), ...parseEnvFile(resolve(root, '.env.local')) }
  for (const [k, v] of Object.entries(process.env)) if (typeof v === 'string') env[k] = v
  return env
}

// ---------------------------------------------------------------------------
// tiny test harness
// ---------------------------------------------------------------------------
let passed = 0
let failed = 0
const failures: string[] = []

function check(cond: boolean, name: string, detail?: unknown): void {
  if (cond) {
    passed++
    console.log(`PASS  ${name}`)
  } else {
    failed++
    failures.push(name)
    console.error(`FAIL  ${name}${detail !== undefined ? ` :: ${JSON.stringify(detail)}` : ''}`)
  }
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function main(): Promise<void> {
  const env = loadEnv()
  const url = env.SUPABASE_URL?.trim() || env.VITE_SUPABASE_URL?.trim()
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const anonKey = env.SUPABASE_ANON_KEY?.trim() || env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url) throw new Error('Missing env SUPABASE_URL (atau VITE_SUPABASE_URL)')
  if (!serviceRoleKey) throw new Error('Missing env SUPABASE_SERVICE_ROLE_KEY')
  if (!anonKey) throw new Error('Missing env SUPABASE_ANON_KEY (atau VITE_SUPABASE_ANON_KEY)')

  const admin = createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })

  const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  const password = `Test!${runId}Pass`
  const mkEmail = (u: string) => `${u}@tirta.local`

  const users: Array<{ key: string; username: string; email: string; id: string }> = []
  const createdAuthIds: string[] = []
  let workspaceId: string | null = null

  async function createTestUser(username: string): Promise<string> {
    const email = mkEmail(username)
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (error || !data.user) throw new Error(`createUser ${username}: ${error?.message ?? 'unknown'}`)
    createdAuthIds.push(data.user.id)
    const { error: profErr } = await admin
      .from('profiles')
      .insert({ id: data.user.id, username, display_name: username, must_change_password: false })
    if (profErr) throw new Error(`insert profile ${username}: ${profErr.message}`)
    return data.user.id
  }

  function anonFor(): SupabaseClient {
    return createClient(url, anonKey!, { auth: { autoRefreshToken: false, persistSession: false } })
  }

  async function signIn(username: string): Promise<SupabaseClient> {
    const client = anonFor()
    const { error } = await client.auth.signInWithPassword({ email: mkEmail(username), password })
    if (error) throw new Error(`signIn ${username}: ${error.message}`)
    return client
  }

  try {
    // ---- setup: workspace sementara + 4 akun ----
    const { data: ws, error: wsErr } = await admin
      .from('workspaces')
      .insert({ name: `RLS Test ${runId}` })
      .select('id')
      .single()
    if (wsErr || !ws) throw new Error(`create test workspace: ${wsErr?.message ?? 'unknown'}`)
    workspaceId = ws.id

    const adminAUser = `rlsa${runId}`.slice(0, 24)
    const adminBUser = `rlsb${runId}`.slice(0, 24)
    const staffCUser = `rlsc${runId}`.slice(0, 24)
    const outsiderDUser = `rlsd${runId}`.slice(0, 24)

    const adminA = await createTestUser(adminAUser)
    const adminB = await createTestUser(adminBUser)
    const staffC = await createTestUser(staffCUser)
    await createTestUser(outsiderDUser)

    await admin.from('workspace_members').insert([
      { workspace_id: workspaceId, user_id: adminA, role: 'admin', active: true },
      { workspace_id: workspaceId, user_id: adminB, role: 'admin', active: true },
      { workspace_id: workspaceId, user_id: staffC, role: 'staff', active: true },
    ])

    await admin.rpc('seed_workspace', { p_workspace_id: workspaceId })

    users.push(
      { key: 'A', username: adminAUser, email: mkEmail(adminAUser), id: adminA },
      { key: 'B', username: adminBUser, email: mkEmail(adminBUser), id: adminB },
      { key: 'C', username: staffCUser, email: mkEmail(staffCUser), id: staffC },
      { key: 'D', username: outsiderDUser, email: mkEmail(outsiderDUser), id: '' },
    )

    const { data: spotRows } = await admin
      .from('spots')
      .select('id, number')
      .eq('workspace_id', workspaceId)
      .eq('number', 7)
      .limit(1)
    const spotId = spotRows?.[0]?.id
    if (!spotId) throw new Error('seed spot not found')

    const { data: otherCat } = await admin
      .from('categories')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('code', 'other_income')
      .maybeSingle()
    const otherCategoryId = otherCat?.id
    const { data: sysCat } = await admin
      .from('categories')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('code', 'ticket_income')
      .maybeSingle()
    const systemCategoryId = sysCat?.id

    const A = await signIn(adminAUser)
    const B = await signIn(adminBUser)
    const C = await signIn(staffCUser)
    const D = await signIn(outsiderDUser)

    // ===================== Admin A & B =====================
    {
      const a = await A.from('spots').select('id').eq('workspace_id', workspaceId)
      check(!a.error && (a.data?.length ?? 0) === 100, 'A dan B: A bisa melihat data workspace (100 spots)', a.error)
      const b = await B.from('spots').select('id').eq('workspace_id', workspaceId)
      check(!b.error && (b.data?.length ?? 0) === 100, 'B bisa melihat data workspace', b.error)
      const bt = await B.from('transactions').select('id').eq('workspace_id', workspaceId)
      check(!bt.error, 'B bisa melihat transaksi', bt.error)
    }

    // ===================== Staff C =====================
    let ticketId = ''
    let txId = ''
    {
      const see = await C.from('spots').select('id').eq('workspace_id', workspaceId)
      check(!see.error && (see.data?.length ?? 0) === 100, 'C bisa melihat data', see.error)

      // insert tiket
      const created = await C.rpc('create_ticket', { p_spot_id: spotId, p_customer_name: 'C', p_note: '' })
      check(!created.error && !!created.data, 'C bisa insert tiket', created.error)
      ticketId = (created.data as { id: string } | null)?.id ?? ''

      // checkout
      const quote = await C.rpc('quote_ticket', { p_ticket_id: ticketId })
      const total = (quote.data as { total: number } | null)?.total ?? 0
      const completed = await C.rpc('complete_ticket', { p_ticket_id: ticketId, p_expected_total: total })
      check(!completed.error, 'C bisa checkout', completed.error)
      txId = (completed.data as { transaction_id: string } | null)?.transaction_id ?? ''

      // tidak bisa void (cancel_ticket admin)
      const voidAttempt = await C.rpc('cancel_ticket', { p_ticket_id: ticketId, p_reason: 'refund please' })
      check(!!voidAttempt.error, 'C tidak bisa void/refund tiket', voidAttempt.error)

      // tidak bisa ubah tarif
      const rateAttempt = await C.from('settings').update({ hourly_rate: 99999 }).eq('workspace_id', workspaceId)
      const rateAfter = await C.from('settings').select('hourly_rate').eq('workspace_id', workspaceId).maybeSingle()
      check(
        !!rateAttempt.error || (rateAfter.data?.hourly_rate ?? 0) !== 99999,
        'C tidak bisa mengubah tarif',
        { rateAttempt: rateAttempt.error, after: rateAfter.data },
      )
    }

    // ===================== Manual transaksi =====================
    {
      // C bisa insert transaksi manual (member)
      const ins = await C.from('transactions').insert({
        workspace_id: workspaceId,
        type: 'in',
        amount: 10000,
        category_id: otherCategoryId,
        date: new Date().toISOString().slice(0, 10),
        note: 'manual C',
        created_by: staffC,
        updated_by: staffC,
      }).select('id').single()
      check(!ins.error, 'C bisa insert transaksi manual', ins.error)
      const manualTxId = (ins.data as { id: string } | null)?.id ?? ''

      // C tidak bisa insert dengan created_by orang lain
      const otherUserIns = await C.from('transactions').insert({
        workspace_id: workspaceId,
        type: 'in',
        amount: 10000,
        category_id: otherCategoryId,
        date: new Date().toISOString().slice(0, 10),
        note: 'x',
        created_by: adminA,
        updated_by: adminA,
      })
      check(!!otherUserIns.error, 'C tidak bisa insert transaksi dengan created_by orang lain', otherUserIns.error)

      // C tidak bisa insert kategori sistem lewat transaksi manual
      const sysIns = await C.from('transactions').insert({
        workspace_id: workspaceId,
        type: 'in',
        amount: 10000,
        category_id: systemCategoryId,
        date: new Date().toISOString().slice(0, 10),
        note: 'x',
        created_by: staffC,
        updated_by: staffC,
      })
      check(!!sysIns.error, 'C tidak bisa insert kategori sistem lewat transaksi manual', sysIns.error)

      // C tidak bisa update transaksi
      const upd = await C.from('transactions').update({ note: 'hacked' }).eq('id', txId)
      const after = await C.from('transactions').select('note').eq('id', txId).maybeSingle()
      check(!!upd.error || !(after.data?.note ?? '').includes('hacked'), 'C tidak bisa update transaksi', { upd: upd.error, after: after.data })

      // C tidak bisa update transaksi manual (admin only)
      const upd2 = await C.from('transactions').update({ amount: 1 }).eq('id', manualTxId)
      const afterManual = await C.from('transactions').select('amount').eq('id', manualTxId).maybeSingle()
      check(!!upd2.error || (afterManual.data?.amount ?? 0) !== 1, 'C tidak bisa update transaksi manual', { upd2: upd2.error, afterManual: afterManual.data })

      // Semua user tidak bisa delete transaksi
      const delC = await C.from('transactions').delete().eq('id', txId)
      const stillC = await C.from('transactions').select('id').eq('id', txId).maybeSingle()
      check(!!delC.error || !!stillC.data, 'C tidak bisa delete transaksi', delC.error)
      const delA = await A.from('transactions').delete().eq('id', txId)
      const stillA = await A.from('transactions').select('id').eq('id', txId).maybeSingle()
      check(!!delA.error || !!stillA.data, 'Admin tidak bisa delete transaksi', delA.error)
      const delD = await D.from('transactions').delete().eq('id', txId)
      check(!!delD.error || !!stillA.data, 'D tidak bisa delete transaksi', delD.error)
    }

    // C tidak bisa mengakses halaman pengguna / kelola user (API menolak di RLS DB)
    {
      const wmIns = await C.from('workspace_members').insert({ workspace_id: workspaceId, user_id: staffC, role: 'admin' })
      check(!!wmIns.error, 'C tidak bisa insert workspace_members (kelola user)', wmIns.error)
      const wmUpd = await C.from('workspace_members').update({ role: 'admin' }).eq('workspace_id', workspaceId).eq('user_id', staffC)
      const roleAfter = await C.from('workspace_members').select('role').eq('workspace_id', workspaceId).eq('user_id', staffC).maybeSingle()
      check(!!wmUpd.error || roleAfter.data?.role === 'staff', 'C tidak bisa mengubah role', { wmUpd: wmUpd.error, roleAfter: roleAfter.data })
      const adminCheck = await C.rpc('is_admin', { ws: workspaceId })
      check(adminCheck.data === false, 'C bukan admin (is_admin=false)', adminCheck)
    }

    // Admin A CAN edit/void manual + manage category (kontras)
    {
      const catIns = await A.from('categories').insert({ workspace_id: workspaceId, code: 'custom', name: 'Kustom', type: 'in' })
      check(!catIns.error, 'Admin bisa insert kategori', catIns.error)
    }

    // ===================== Outsider D =====================
    {
      const tables = ['workspaces', 'profiles', 'workspace_members', 'settings', 'categories', 'spots', 'tickets', 'transactions', 'transaction_audit'] as const
      for (const table of tables) {
        const r = await D.from(table).select('*')
        check((r.data?.length ?? 0) === 0, `D tidak bisa melihat apa pun di ${table}`, { count: r.data?.length, error: r.error?.message })
      }
      // D tidak bisa insert transaksi
      const dIns = await D.from('transactions').insert({
        workspace_id: workspaceId,
        type: 'in',
        amount: 1000,
        category_id: otherCategoryId,
        date: new Date().toISOString().slice(0, 10),
        created_by: null,
        updated_by: null,
      } as never)
      check(!!dIns.error, 'D tidak bisa insert transaksi', dIns.error)
      // D tidak bisa membuat tiket
      const dTicket = await D.rpc('create_ticket', { p_spot_id: spotId, p_customer_name: 'x', p_note: '' })
      check(!!dTicket.error, 'D tidak bisa insert tiket', dTicket.error)
    }

    // ===================== Laporan member-only =====================
    {
      const balD = await D.rpc('get_balance')
      check(!!balD.error, 'D tidak bisa memanggil get_balance', balD.error)
      const balC = await C.rpc('get_balance')
      check(!balC.error, 'C bisa memanggil get_balance', balC.error)
    }

    console.log(`\nRLS TEST 4 akun: passed=${passed} failed=${failed}`)
    if (failed > 0) {
      console.error('Gagal:', failures.join('; '))
      process.exitCode = 1
    }
  } catch (err) {
    console.error('FATAL', err instanceof Error ? err.message : err)
    process.exitCode = 1
  } finally {
    // cleanup sementara
    try {
      if (workspaceId) {
        // audit memblokir delete transaksi (on delete restrict); hapus audit dulu.
        await admin.from('transaction_audit').delete().eq('workspace_id', workspaceId)
        await admin.from('workspace_members').delete().eq('workspace_id', workspaceId)
        await admin.from('workspaces').delete().eq('id', workspaceId)
      }
      for (const id of createdAuthIds) {
        await admin.auth.admin.deleteUser(id)
      }
    } catch (cleanupErr) {
      console.error('cleanup warning:', cleanupErr instanceof Error ? cleanupErr.message : cleanupErr)
    }
  }
}

main().catch((err: unknown) => {
  console.error('test-rls failed:', err instanceof Error ? err.message : err)
  process.exitCode = 1
})
