/**
 * POST /api/admin/users
 *
 * Header `Authorization: Bearer <access_token>`.
 * Verifikasi JWT dengan ANON client; cek pemanggil admin aktif; validasi Zod.
 * Buat auth user `<username>@tirta.local` email_confirm=true; insert
 * `profiles` + `workspace_members`. Jika insert gagal, rollback (hapus auth
 * user yang baru dibuat). Response TIDAK pernah mengembalikan service role.
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { ApiError, badRequest, requireAdmin } from '../_lib/auth'
import { createUserSchema, isZodError, type CreateUserInput } from '../_lib/validation'
import { getSupabaseAdmin, usernameToEmail } from '../_lib/supabaseAdmin'

function parseJsonBody(req: VercelRequest): unknown {
  const raw: unknown = req.body
  if (raw == null || raw === '') return {}
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw)
    } catch {
      throw badRequest('Body bukan JSON valid.', 'invalid_json')
    }
  }
  return raw
}

function sendError(res: VercelResponse, error: unknown): void {
  if (error instanceof ApiError) {
    res.status(error.statusCode).json({ error: error.code, message: error.message })
    return
  }
  // Jangan bocorkan detail internal/secret. Tidak mencetak body secret.
  res.status(500).json({ error: 'server_error', message: 'Terjadi kesalahan. Coba lagi.' })
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      res.status(405).json({ error: 'method_not_allowed', message: 'Method tidak diizinkan.' })
      return
    }

    // 1. Bearer token -> verifikasi JWT dengan anon client -> cek admin aktif.
    const ctx = await requireAdmin(req)

    // 2. Validasi Zod.
    let input: CreateUserInput
    try {
      input = createUserSchema.parse(parseJsonBody(req))
    } catch (error) {
      if (isZodError(error)) {
        res.status(422).json({
          error: 'validation_error',
          message: 'Input tidak valid.',
          issues: error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        })
        return
      }
      throw error
    }

    const { username, displayName, role, temporaryPassword } = input
    const workspaceId = ctx.workspaceId
    const admin = getSupabaseAdmin()

    // 3. Username unik (case-insensitive via indeks lower; kita simpan lowercase).
    const { data: existing, error: existingError } = await admin
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle<{ id: string }>()

    if (existingError) throw new ApiError(500, 'server_error', 'Gagal memeriksa username.')
    if (existing) throw new ApiError(409, 'username_taken', 'Username sudah dipakai.')

    // 4. Buat auth user `<username>@tirta.local`, email_confirm true.
    const email = usernameToEmail(username)
    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: { username, display_name: displayName },
    })

    const authUserId = created.user?.id
    if (createError || !authUserId) {
      // Auth user tidak terbuat -> tidak ada yang di-rollback di DB.
      throw new ApiError(400, 'auth_create_failed', 'Gagal membuat user. Coba lagi.')
    }

    // 5. Insert profiles + workspace_members; rollback auth user bila gagal.
    let profileInserted = false
    let memberInserted = false
    try {
      const { error: profileError } = await admin.from('profiles').insert({
        id: authUserId,
        username,
        display_name: displayName,
        must_change_password: true,
      })
      if (profileError) throw profileError
      profileInserted = true

      const { error: memberError } = await admin.from('workspace_members').insert({
        workspace_id: workspaceId,
        user_id: authUserId,
        role,
        active: true,
      })
      if (memberError) throw memberError
      memberInserted = true
    } catch (insertError) {
      // ROLLBACK: bersihkan baris yang mungkin sudah masuk, lalu hapus auth user baru.
      // (FK on delete restrict -> hapus baris app dulu.)
      try {
        if (memberInserted) {
          await admin
            .from('workspace_members')
            .delete()
            .eq('workspace_id', workspaceId)
            .eq('user_id', authUserId)
        }
      } catch {
        /* best-effort */
      }
      try {
        if (profileInserted) {
          await admin.from('profiles').delete().eq('id', authUserId)
        }
      } catch {
        /* best-effort */
      }
      try {
        await admin.auth.admin.deleteUser(authUserId)
      } catch {
        /* best-effort; jangan bocorkan detail */
      }
      void insertError
      throw new ApiError(500, 'server_error', 'Gagal menyimpan data user; dibatalkan.')
    }

    // 6. Response tidak pernah mengembalikan service role atau auth internals.
    res.status(201).json({
      user: {
        id: authUserId,
        username,
        displayName,
        role,
        active: true,
        mustChangePassword: true,
      },
    })
  } catch (error) {
    sendError(res, error)
  }
}
