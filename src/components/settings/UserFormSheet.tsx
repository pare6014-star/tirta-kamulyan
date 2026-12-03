import { useState } from 'react'
import { toast } from 'sonner'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useCreateUser } from '@/queries/useUsers'
import { messageFromError } from '@/lib/errors'
import type { Role } from '@/types'

const USERNAME_RE = /^[a-z0-9._-]{3,24}$/

function randomPassword(len: number): string {
  const chars = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = new Uint32Array(len)
  crypto.getRandomValues(bytes)
  let out = ''
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length]
  return out
}

export function UserFormSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const create = useCreateUser()
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState<Role>('staff')
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  async function save() {
    setError(null); setDone(null)
    const u = username.trim().toLowerCase()
    if (!USERNAME_RE.test(u)) { setError('Username 3-24 karakter huruf kecil/angka/titik/garis bawah/strip.'); return }
    if (displayName.trim().length < 2) { setError('Nama tampilan minimal 2 karakter.'); return }
    if (temporaryPassword.length < 8) { setError('Password sementara minimal 8 karakter.'); return }
    try {
      await create.mutateAsync({ username: u, displayName: displayName.trim(), role, temporaryPassword })
      setDone(temporaryPassword)
      toast.success('Pengguna ditambahkan.')
    } catch (e) { setError(messageFromError(e)) }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Tambah pengguna"
      footer={<Button className="w-full" disabled={create.isPending} onClick={() => void save()}>{create.isPending ? 'Menyimpan…' : 'Simpan'}</Button>}
    >
      <div className="flex flex-col gap-3">
        {done ? (
          <div className="rounded-control border border-line bg-teal-soft p-3 text-sm">
            <p className="font-semibold text-ink">Password sementara (tampil sekali):</p>
            <code className="mt-1 block break-all">{done}</code>
            <Button variant="secondary" className="mt-2" onClick={() => void navigator.clipboard?.writeText(done)}>Salin</Button>
          </div>
        ) : null}
        <div><label className="text-sm font-medium text-ink" htmlFor="u_username">Username</label><Input id="u_username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} maxLength={24} /></div>
        <div><label className="text-sm font-medium text-ink" htmlFor="u_name">Nama tampilan</label><Input id="u_name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} /></div>
        <SegmentedControl label="Role" value={role} onChange={(v) => setRole(v as Role)} options={[{ value: 'staff', label: 'Staff' }, { value: 'admin', label: 'Admin' }]} />
        <div>
          <label className="text-sm font-medium text-ink" htmlFor="u_pass">Password sementara</label>
          <div className="flex gap-2">
            <Input id="u_pass" value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} maxLength={72} />
            <Button variant="secondary" onClick={() => setTemporaryPassword(randomPassword(12))}>Buat password</Button>
          </div>
        </div>
        {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
      </div>
    </Sheet>
  )
}
