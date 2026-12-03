/**
 * Validasi Zod untuk API pengguna.
 *
 * Aturan (plan 7.1 / 7.5):
 * - username: 3-24 karakter, huruf kecil, angka, titik, garis bawah, strip.
 *   dinormalisasi trim + lowercase. Username immutable setelah dibuat.
 * - password: minimal 8 karakter, maksimal 72 karakter.
 * - role: 'admin' | 'staff'.
 */
import { z } from 'zod'

/** Sama dengan `USERNAME_PATTERN` di `src/services/authService.ts`. */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,24}$/
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 72
export const DISPLAY_NAME_MAX_LENGTH = 60

/** Normalisasi username sebelum validasi: trim + lowercase. */
export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase()
}

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username minimal 3 karakter.')
  .max(24, 'Username maksimal 24 karakter.')
  .regex(USERNAME_PATTERN, 'Username hanya huruf kecil, angka, titik, garis bawah, strip.')

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password minimal ${PASSWORD_MIN_LENGTH} karakter.`)
  .max(PASSWORD_MAX_LENGTH, `Password maksimal ${PASSWORD_MAX_LENGTH} karakter.`)

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Nama tampilan wajib diisi.')
  .max(DISPLAY_NAME_MAX_LENGTH, `Nama tampilan maksimal ${DISPLAY_NAME_MAX_LENGTH} karakter.`)

export const roleSchema = z.enum(['admin', 'staff'])

/** POST /api/admin/users body. */
export const createUserSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
  role: roleSchema,
  temporaryPassword: passwordSchema,
})

export type CreateUserInput = z.infer<typeof createUserSchema>

/** PATCH /api/admin/users/[id] body. */
export const updateUserSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('role'), role: roleSchema }),
  z.object({ action: z.literal('disable') }),
  z.object({ action: z.literal('enable') }),
  z.object({ action: z.literal('resetPassword'), temporaryPassword: passwordSchema }),
])

export type UpdateUserInput = z.infer<typeof updateUserSchema>

/** UUID untuk `[id]`. */
export const userIdSchema = z.string().uuid('ID user tidak valid.')

export type Role = z.infer<typeof roleSchema>

/** `true` hanya untuk parse error; pesan disatukan. */
export function isZodError(error: unknown): error is z.ZodError {
  return error instanceof z.ZodError
}
