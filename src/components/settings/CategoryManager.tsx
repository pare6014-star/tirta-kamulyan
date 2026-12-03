import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Input } from '@/components/ui/Input'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  useArchiveCategory, useCategories, useCreateCategory, useRestoreCategory, useUpdateCategory,
} from '@/queries/useCategories'
import { messageFromError } from '@/lib/errors'
import type { Category, TransactionType } from '@/types'

export function CategoryManager({ admin }: { admin: boolean }) {
  const categoriesQuery = useCategories()
  const [type, setType] = useState<TransactionType>('in')
  const [name, setName] = useState('')
  const create = useCreateCategory()
  const update = useUpdateCategory()
  const archive = useArchiveCategory()
  const restore = useRestoreCategory()
  const [confirmArchive, setConfirmArchive] = useState<Category | null>(null)
  const [showArchived, setShowArchived] = useState(false)

  const list = (categoriesQuery.data ?? []).filter((c) => c.type === type)
  const active = list.filter((c) => !c.archived_at)
  const archived = list.filter((c) => c.archived_at)

  async function add() {
    if (!admin) return
    if (name.trim().length < 2) { toast.error('Nama kategori minimal 2 karakter.'); return }
    try { await create.mutateAsync({ name: name.trim(), type }); setName(''); toast.success('Kategori ditambahkan.') }
    catch (e) { toast.error(messageFromError(e)) }
  }

  async function rename(cat: Category) {
    if (!admin || cat.is_system) return
    const next = window.prompt('Nama kategori', cat.name)
    if (next === null) return
    if (next.trim().length < 2) { toast.error('Nama kategori minimal 2 karakter.'); return }
    try { await update.mutateAsync({ id: cat.id, name: next.trim() }); toast.success('Kategori diubah.') }
    catch (e) { toast.error(messageFromError(e)) }
  }

  async function doArchive(cat: Category) {
    try { await archive.mutateAsync({ id: cat.id }); toast.success('Kategori diarsipkan.'); setConfirmArchive(null) }
    catch (e) { toast.error(messageFromError(e)); setConfirmArchive(null) }
  }

  async function doRestore(cat: Category) {
    try { await restore.mutateAsync({ id: cat.id }); toast.success('Kategori dipulihkan.') }
    catch (e) { toast.error(messageFromError(e)) }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <SegmentedControl
        label="Jenis kategori"
        value={type}
        onChange={(v) => setType(v as TransactionType)}
        options={[{ value: 'in', label: 'Masuk' }, { value: 'out', label: 'Keluar' }]}
      />

      {admin ? (
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama kategori" maxLength={40} />
          <Button onClick={() => void add()} disabled={create.isPending}>Tambah</Button>
        </div>
      ) : null}

      {categoriesQuery.isLoading ? <Skeleton className="h-20 w-full" /> : (
        <ul className="flex flex-col gap-1">
          {active.map((cat) => (
            <li key={cat.id} className="flex min-h-11 items-center justify-between gap-2 rounded-control border border-line px-3">
              <span className="truncate text-sm text-ink">
                {cat.name}{cat.is_system ? <span className="text-muted"> (sistem)</span> : null}
              </span>
              {admin && !cat.is_system ? (
                <span className="flex gap-1">
                  <Button variant="ghost" size="md" onClick={() => void rename(cat)}>Ubah</Button>
                  <Button variant="ghost" size="md" onClick={() => setConfirmArchive(cat)}>Arsipkan</Button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {archived.length > 0 ? (
        <div>
          <Button variant="ghost" size="md" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? 'Sembunyikan' : 'Lihat'} terarsip ({archived.length})
          </Button>
          {showArchived ? (
            <ul className="mt-1 flex flex-col gap-1">
              {archived.map((cat) => (
                <li key={cat.id} className="flex min-h-11 items-center justify-between gap-2 rounded-control border border-line px-3 opacity-70">
                  <span className="truncate text-sm text-ink">{cat.name}</span>
                  {admin ? <Button variant="ghost" size="md" onClick={() => void doRestore(cat)}>Pulihkan</Button> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmArchive !== null}
        title="Arsipkan kategori?"
        description="Kategori tidak dihapus; hanya disembunyikan dari form. Kategori sistem tidak bisa diarsipkan."
        confirmLabel="Arsipkan"
        loading={archive.isPending}
        tone="danger"
        onClose={() => setConfirmArchive(null)}
        onConfirm={() => { if (confirmArchive) void doArchive(confirmArchive) }}
      />
    </Card>
  )
}
