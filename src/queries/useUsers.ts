import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { invalidateUsersData, keys } from '@/queries/keys'
import type { Profile, Role, WorkspaceMember } from '@/types'

const USER_COLUMNS = [
  'workspace_id, user_id, role, active, created_at',
  'profile:profiles!workspace_members_user_id_fkey(id, username, display_name, must_change_password, created_at, updated_at)',
].join(', ')

export interface UserListItem extends WorkspaceMember {
  profile: Profile
  /** Salinan datar agar komponen bisa memakai user.username tanpa membuka profile. */
  username: string
  display_name: string
  must_change_password: boolean
}

export interface CreateUserInput {
  username: string
  displayName: string
  role: Role
  temporaryPassword: string
}

export type UserAction = 'role' | 'disable' | 'enable' | 'resetPassword'

export interface UpdateUserInput {
  userId?: string
  /** Alias untuk pemanggil yang memakai `id`. */
  id?: string
  action: UserAction
  role?: Role
  temporaryPassword?: string
}

async function requireAccessToken(): Promise<string> {
  const { data, error } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (error || !token) throw new Error('Sesi berakhir. Silakan login ulang.')
  return token
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as Record<string, unknown> | null
    if (payload) {
      const candidate = payload.message ?? payload.error
      if (typeof candidate === 'string' && candidate) return candidate
    }
  } catch {
    // Abaikan body yang bukan JSON.
  }
  return 'Terjadi kesalahan. Coba lagi.'
}

async function apiRequest(path: string, method: 'POST' | 'PATCH', body: unknown): Promise<void> {
  const token = await requireAccessToken()
  const headers = new Headers()
  headers.set('Content-Type', 'application/json')
  headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(path, {
    method,
    headers,
    body: JSON.stringify(body),
  })

  if (!response.ok) throw new Error(await readErrorMessage(response))
}

export async function fetchUsers(): Promise<UserListItem[]> {
  const { data, error } = await supabase
    .from('workspace_members')
    .select(USER_COLUMNS)
    .order('created_at', { ascending: true })

  if (error) throw error

  const rows = (data ?? []) as unknown as Array<
    WorkspaceMember & { profile: Profile | Profile[] | null }
  >

  return rows
    .map((row) => {
      const profile = Array.isArray(row.profile) ? row.profile[0] : row.profile
      if (!profile) return null
      return {
        ...row,
        profile,
        username: profile.username,
        display_name: profile.display_name,
        must_change_password: profile.must_change_password,
      }
    })
    .filter((row): row is UserListItem => row !== null)
}

export async function createUser(input: CreateUserInput): Promise<void> {
  await apiRequest('/api/admin/users', 'POST', {
    username: input.username,
    displayName: input.displayName,
    role: input.role,
    temporaryPassword: input.temporaryPassword,
  })
}

export async function updateUser(input: UpdateUserInput): Promise<void> {
  const body: Record<string, unknown> = { action: input.action }
  if (input.action === 'role') body.role = input.role
  if (input.action === 'resetPassword') body.temporaryPassword = input.temporaryPassword

  const userId = input.userId ?? input.id
  if (!userId) throw new Error('Pengguna tidak ditemukan.')

  await apiRequest(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    'PATCH',
    body,
  )
}

export function useUsers() {
  return useQuery({
    queryKey: keys.users(),
    queryFn: fetchUsers,
  })
}

export function useCreateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateUserInput) => createUser(input),
    onSuccess: () => invalidateUsersData(queryClient),
  })
}

export function useUpdateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateUserInput) => updateUser(input),
    onSuccess: () => invalidateUsersData(queryClient),
  })
}
