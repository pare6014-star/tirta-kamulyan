import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { Input } from '@/components/ui/Input'
import { useUpdateSettings } from '@/queries/useSettings'
import { formatRupiah } from '@/lib/currency'
import { messageFromError } from '@/lib/errors'
import type { Settings } from '@/types'

export function BusinessSection({ settings, admin }: { settings: Settings | null; admin: boolean }) {
  const [businessName, setBusinessName] = useState(settings?.business_name ?? 'Tirta Kamulyan')
  const [openingBalance, setOpeningBalance] = useState(settings?.opening_balance ?? 0)
  const [hourlyRate, setHourlyRate] = useState(settings?.hourly_rate ?? 25_000)
  const update = useUpdateSettings()

  async function save() {
    if (!admin) return
    if (!businessName.trim()) { toast.error('Nama usaha wajib.'); return }
    if (hourlyRate <= 0) { toast.error('Tarif harus lebih dari 0.'); return }
    try {
      await update.mutateAsync({
        businessName: businessName.trim(),
        openingBalance: Math.trunc(openingBalance),
        hourlyRate: Math.trunc(hourlyRate),
      })
      toast.success('Pengaturan disimpan.')
    } catch (e) { toast.error(messageFromError(e)) }
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div>
        <label className="text-sm font-medium text-ink" htmlFor="business_name">Nama usaha</label>
        <Input id="business_name" value={businessName} onChange={(e) => setBusinessName(e.target.value)} disabled={!admin} maxLength={60} />
      </div>
      <div>
        <label className="text-sm font-medium text-ink" htmlFor="opening_balance">Saldo awal</label>
        <CurrencyInput value={openingBalance} onValueChange={setOpeningBalance} disabled={!admin} />
        <p className="mt-1 text-xs text-muted">Saldo sebelum transaksi pertama.</p>
      </div>
      <div>
        <label className="text-sm font-medium text-ink" htmlFor="hourly_rate">Tarif per jam</label>
        <CurrencyInput value={hourlyRate} onValueChange={setHourlyRate} disabled={!admin} />
        <p className="mt-1 text-xs text-muted">
          Berlaku untuk tiket baru. Tiket aktif memakai tarif lama. Contoh: {formatRupiah(hourlyRate)}/jam.
        </p>
      </div>
      {admin ? <Button onClick={() => void save()} disabled={update.isPending}>{update.isPending ? 'Menyimpan…' : 'Simpan'}</Button> : null}
    </Card>
  )
}
