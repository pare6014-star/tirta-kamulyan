import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Badge } from '@/components/ui/Badge'
import { Skeleton } from '@/components/ui/Skeleton'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { useUpdateUser, useUsers, type UserListItem } from '@/queries/useUsers'
import { messageFromError } from '@/lib/errors'
import { UserFormSheet } from './UserFormSheet'

function initials(name: string): string {
  return name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?'
}

export function UserManager() {
  const usersQuery = useUsers()
  const update = useUpdateUser()
  const [creating, setCreating] = useState(false)
  const [confirm, setConfirm] = useState<{ user: UserListItem; action: 'disable' | 'enable' | 'role' | 'resetPassword'; role?: 'admin' | 'staff'; temporaryPassword?: string; label: string; text: string } | null>(null)
  const [resetPasswordShown, setResetPasswordShown] = useState<string | null>(null)

  const users = usersQuery.data ?? []
  const adminCount = users.filter((u) => u.active && u.role === 'admin').length

  async function runConfirm() {
    if (!confirm) return
    try {
      await update.mutateAsync({
        userId: confirm.user.user_id,
        action: confirm.action,
        role: confirm.role,
        temporaryPassword: confirm.temporaryPassword,
      })
      toast.success('Berhasil.')
      if (confirm.action === 'resetPassword' && confirm.temporaryPassword) setResetPasswordShown(confirm.temporaryPassword)
      setConfirm(null)
    } catch (e) { toast.error(messageFromError(e)); setConfirm(null) }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)}>Tambah pengguna</Button>
      </div>

      {resetPasswordShown ? (
        <Card className="flex flex-col gap-2 p-4">
          <p className="text-sm font-semibold text-ink">Password sementara (tampil sekali):</p>
          <code className="rounded-control bg-canvas px-3 py-2 text-sm">{resetPasswordShown}</code>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void navigator.clipboard?.writeText(resetPasswordShown)}>Salin</Button>
            <Button variant="ghost" onClick={() => setResetPasswordShown(null)}>Tutup</Button>
          </div>
          <p className="text-xs text-muted">Tunjukkan ke user. Password hanya tampil sekali.</p>
        </Card>
      ) : null}

      {usersQuery.isLoading ? <Skeleton className="h-24 w-full" /> : usersQuery.isError ? (
        <ErrorState message={messageFromError(usersQuery.error)} onRetry={() => void usersQuery.refetch()} />
      ) : users.length === 0 ? (
        <EmptyState title="Belum ada pengguna" description="Tambah admin/staff." action={<Button onClick={() => setCreating(true)}>Tambah</Button>} />
      ) : (
        <ul className="flex flex-col gap-2">
          {users.map((u) => (
            <li key={u.user_id}>
              <Card className="flex flex-col gap-2 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-soft text-sm font-bold text-teal">{initials(u.display_name)}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{u.display_name}</p>
                    <p className="truncate text-xs text-muted">@{u.username}</p>
                  </div>
                  <div className="flex flex-wrap justify-end gap-1">
                    <Badge tone={u.role === 'admin' ? 'teal' : 'neutral'}>{u.role === 'admin' ? 'Admin' : 'Staff'}</Badge>
                    <Badge tone={u.active ? 'teal' : 'danger'}>{u.active ? 'Aktif' : 'Nonaktif'}</Badge>
                  </div>
                </div>
                {u.must_change_password ? <p className="text-xs text-muted">Password sementara belum diganti.</p> : null}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" size="md" onClick={() => setConfirm({ user: u, action: 'role', role: u.role === 'admin' ? 'staff' : 'admin', label: u.role === 'admin' ? 'Jadikan staff' : 'Jadikan admin', text: `Ubah role ${u.username}?` })}>
                    {u.role === 'admin' ? 'Jadikan staff' : 'Jadikan admin'}
                  </Button>
                  <Button variant="secondary" size="md" onClick={() => setConfirm({ user: u, action: u.active ? 'disable' : 'enable', label: u.active ? 'Nonaktifkan' : 'Aktifkan', text: u.active ? `Nonaktifkan ${u.username}?` : `Aktifkan ${u.username}?` })}>
                    {u.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </Button>
                  <Button variant="secondary" size="md" onClick={() => {
                    const temporaryPassword = randomPassword(12)
                    setConfirm({ user: u, action: 'resetPassword', temporaryPassword, label: 'Reset password', text: `Reset password ${u.username}? Password sementara tampil sekali.` })
                  }}>Reset password</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <UserFormSheet open={creating} onClose={() => setCreating(false)} />
      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.label ?? 'Konfirmasi'}
        description={(confirm?.text ?? '') + (confirm?.action === 'disable' && adminCount <= 1 && confirm.user.role === 'admin' ? ' Admin terakhir tidak bisa dinonaktifkan.' : '')}
        confirmLabel={confirm?.label ?? 'Konfirmasi'}
        tone={confirm?.action === 'disable' ? 'danger' : 'primary'}
        loading={update.isPending}
        onClose={() => setConfirm(null)}
        onConfirm={() => void runConfirm()}
      />
    </div>
  )
}

function randomPassword(len: number): string {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint32Array(len)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length]
  return out
}
