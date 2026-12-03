import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/context/AuthProvider'
import { messageFromError } from '@/lib/errors'

export function ProfileSection() {
  const { user, updateDisplayName } = useAuth()
  const [name, setName] = useState(user?.profile.display_name ?? '')
  const [saving, setSaving] = useState(false)

  async function save() {
    const trimmed = name.trim()
    if (trimmed.length < 2) { toast.error('Nama minimal 2 karakter.'); return }
    setSaving(true)
    try {
      await updateDisplayName(trimmed)
      toast.success('Nama disimpan.')
    } catch (e) {
      toast.error(messageFromError(e))
    } finally { setSaving(false) }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div>
        <label className="text-sm font-medium text-ink" htmlFor="username">Username</label>
        <Input id="username" value={user?.profile.username ?? ''} readOnly disabled />
      </div>
      <div>
        <label className="text-sm font-medium text-ink" htmlFor="display_name">Nama tampilan</label>
        <Input id="display_name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save()} disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan'}</Button>
        <Link to="/ganti-password" className="inline-flex min-h-11 items-center rounded-control border border-line bg-surface px-4 text-sm font-semibold text-ink">
          Ganti password
        </Link>
      </div>
    </Card>
  )
}
