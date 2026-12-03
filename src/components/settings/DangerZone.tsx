import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Input } from '@/components/ui/Input'

export function DangerZone() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')

  return (
    <Card className="flex flex-col gap-2 border-danger p-4">
      <h3 className="text-sm font-semibold text-danger">Reset data</h3>
      <p className="text-xs text-muted">Aksi berbahaya. Ekspor CSV backup dulu. Butuh ketik HAPUS.</p>
      <Button variant="danger" className="w-full" onClick={() => setOpen(true)}>Reset data</Button>
      <ConfirmDialog
        open={open}
        title="Reset data?"
        description="Tidak ada hard delete di backend. Untuk reset penuh, lakukan manual di Supabase setelah backup. Ketik HAPUS untuk konfirmasi."
        confirmLabel="Konfirmasi"
        tone="danger"
        onClose={() => { setOpen(false); setText('') }}
        onConfirm={() => {
          if (text !== 'HAPUS') { toast.error('Ketik HAPUS.'); return }
          toast.info('Reset data manual di Supabase. Backup CSV sudah bisa dibuat di Data.')
          setOpen(false); setText('')
        }}
      />
      <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="HAPUS" />
    </Card>
  )
}
