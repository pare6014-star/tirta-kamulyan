/**
 * PATCH /api/admin/users/[id]
 *
 * Body (salah satu):
 *   { action: "role", role: "admin" | "staff" }
 *   { action: "disable" }
 *   { action: "enable" }
 *   { action: "resetPassword", temporaryPassword: "..." }
 *
 * Hanya admin aktif. LAST ADMIN GUARD: tidak boleh menonaktifkan/menurunkan
 * admin aktif terakhir. Tidak ada hard delete user.
 * - disable: membership active=false + ban auth user + sign out SEMUA session.
 * - resetPassword: password sementara + must_change_password=true + sign out
 *   SEMUA session. (GoTrue `UpdatePassword` merevoke semua session.)
 */
import type { VercelRequest, VercelResponse } from '@vercel/node'
import {
  ApiError,
  assertNotLastAdmin,
  badRequest,
  countOtherActiveAdmins,
  requireAdmin,
  requireTargetMember,
} from '../../_lib/auth'
import { isZodError, updateUserSchema, userIdSchema, type UpdateUserInput } from '../../_lib/validation'
import {
  banUser,
  getSupabaseAdmin,
  INDEFINITE_BAN_DURATION,
  NO_BAN,
  setUserPassword,
  signOutAllSessions,
} from '../../_lib/supabaseAdmin'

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
  res.status(500).json({ error: 'server_error', message: 'Terjadi kesalahan. Coba lagi.' })
}

function getRouteId(req: VercelRequest): string {
  const raw = req.query.id
  const value = Array.isArray(raw) ? raw[0] : raw
  if (!value || typeof value !== 'string') throw badRequest('ID user tidak valid.', 'invalid_id')
  return value
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  try {
    if (req.method !== 'PATCH') {
      res.setHeader('Allow', 'PATCH')
      res.status(405).json({ error: 'method_not_allowed', message: 'Method tidak diizinkan.' })
      return
    }

    // Admin aktif.
    const ctx = await requireAdmin(req)

    // ID target.
    let userId: string
    try {
      userId = userIdSchema.parse(getRouteId(req))
    } catch (error) {
      if (isZodError(error)) {
        res.status(400).json({ error: 'invalid_id', message: 'ID user tidak valid.' })
        return
      }
      throw error
    }

    // Validasi Zod body.
    let body: UpdateUserInput
    try {
      body = updateUserSchema.parse(parseJsonBody(req))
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

    // Target harus anggota workspace pemanggil.
    const target = await requireTargetMember(ctx.workspaceId, userId)
    const workspaceId = ctx.workspaceId
    const admin = getSupabaseAdmin()

    const currentlyActiveAdmin = target.role === 'admin' && target.active

    if (body.action === 'role') {
      // LAST ADMIN GUARD untuk penurunan admin -> staff.
      const remainsActiveAdminAfter = target.active && body.role === 'admin'
      const otherActiveAdmins = await countOtherActiveAdmins(workspaceId, userId)
      assertNotLastAdmin(currentlyActiveAdmin, remainsActiveAdminAfter, otherActiveAdmins)

      const { error } = await admin
        .from('workspace_members')
        .update({ role: body.role })
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
      if (error) throw new ApiError(500, 'server_error', 'Gagal mengubah role.')

      res.status(200).json({ user: { id: userId, role: body.role, active: target.active } })
      return
    }

    if (body.action === 'disable') {
      // LAST ADMIN GUARD untuk menonaktifkan admin aktif terakhir.
      const otherActiveAdmins = await countOtherActiveAdmins(workspaceId, userId)
      assertNotLastAdmin(currentlyActiveAdmin, false, otherActiveAdmins)

      // Sign out SEMUA session dulu (sebelum ban; POST /logout menolak user banned).
      // Idempotent: kalau sudah nonaktif+banned, session sudah dicabut sebelumnya.
      if (target.active) {
        await signOutAllSessions(userId)
      }

      // Ban auth user.
      await banUser(userId, INDEFINITE_BAN_DURATION)

      // membership active = false. Tidak ada hard delete.
      const { error } = await admin
        .from('workspace_members')
        .update({ active: false })
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
      if (error) throw new ApiError(500, 'server_error', 'Gagal menonaktifkan user.')

      res.status(200).json({ user: { id: userId, active: false } })
      return
    }

    if (body.action === 'enable') {
      // Unban + aktifkan. Tidak pernah mengurangi jumlah admin; no last-admin issue.
      await banUser(userId, NO_BAN)

      const { error } = await admin
        .from('workspace_members')
        .update({ active: true })
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
      if (error) throw new ApiError(500, 'server_error', 'Gagal mengaktifkan user.')

      res.status(200).json({ user: { id: userId, active: true } })
      return
    }

    // action === 'resetPassword'
    // LAST ADMIN GUARD tidak diperlukan (tidak mengurangi admin), tetapi user tetap admin.
    // Set password sementara. GoTrue `UpdatePassword` merevoke SEMUA session.
    await setUserPassword(userId, body.temporaryPassword)

    // must_change_password = true. Jangan ubah username/role/active.
    const { error } = await admin
      .from('profiles')
      .update({ must_change_password: true })
      .eq('id', userId)
    if (error) throw new ApiError(500, 'server_error', 'Gagal mereset password.')

    // Sign out SEMUA session. `setUserPassword` sudah merevoke; ini pengaman tambahan.
    // Tidak ada hard delete. Error revocation tambahan tidak membatalkan reset.
    try {
      await signOutAllSessions(userId)
    } catch {
      // Session sudah dicabut oleh `setUserPassword`. Jangan bocorkan detail.
    }

    res.status(200).json({ user: { id: userId, mustChangePassword: true } })
  } catch (error) {
    sendError(res, error)
  }
}
