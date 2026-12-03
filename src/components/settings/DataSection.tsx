import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { csvFilename, downloadCsv, toCsv, TRANSACTION_CSV_HEADERS, type CsvValue } from '@/lib/csv'
import { todayISO, lastNDays } from '@/lib/date'
import { fetchTransactions, type TransactionWithRelations } from '@/services/transactionService'
import { fetchTicketHistory } from '@/services/ticketService'
import { fetchDailyReport } from '@/services/reportService'
import { messageFromError } from '@/lib/errors'

function transactionRow(t: TransactionWithRelations): CsvValue[] {
  return [
    t.date,
    t.type === 'in' ? 'Masuk' : 'Keluar',
    t.category?.name ?? '',
    t.amount,
    t.note,
    t.ticket?.code ?? '',
    t.ticket?.spot?.number ?? t.spot?.number ?? '',
    t.ticket?.duration_minutes ?? '',
    t.ticket?.rate_per_hour ?? '',
    t.ticket?.total_amount ?? '',
    t.created_by_profile?.username ?? '',
    t.updated_by_profile?.username ?? '',
    t.voided_by_profile?.username ?? '',
    t.void_reason ?? '',
  ]
}

async function fetchAllTransactions(): Promise<TransactionWithRelations[]> {
  const out: TransactionWithRelations[] = []
  let offset = 0
  for (;;) {
    const page = await fetchTransactions({ limit: 100, offset })
    out.push(...page)
    if (page.length < 100) break
    offset += 100
  }
  return out
}

export function DataSection() {
  const [busy, setBusy] = useState<null | 'transactions' | 'tickets' | 'daily'>(null)

  async function run(kind: 'transactions' | 'tickets' | 'daily') {
    setBusy(kind)
    try {
      const today = todayISO()
      if (kind === 'transactions') {
        const rows = await fetchAllTransactions()
        downloadCsv(csvFilename('transaksi', today), toCsv(TRANSACTION_CSV_HEADERS, rows.map(transactionRow)))
      } else if (kind === 'tickets') {
        const { from, to } = lastNDays(30, today)
        const tickets = await fetchTicketHistory({ from, to, limit: 1000 })
        downloadCsv(csvFilename('tiket', today), toCsv(
          ['Kode', 'Tempat', 'Pelanggan', 'Masuk', 'Keluar', 'Durasi (menit)', 'Tarif per Jam', 'Total', 'Status', 'Petugas'],
          tickets.map((t) => [t.code, t.spot?.number ?? '', t.customer_name, t.entered_at, t.exited_at ?? '', t.duration_minutes ?? '', t.rate_per_hour, t.total_amount ?? '', t.status, t.created_by_profile?.username ?? '']),
        ))
      } else {
        const { from, to } = lastNDays(30, today)
        const daily = await fetchDailyReport({ from, to })
        downloadCsv(csvFilename('laporan', today), toCsv(
          ['Tanggal', 'Pendapatan Tiket', 'Warung', 'Masuk Lain', 'Total Masuk', 'Total Keluar', 'Laba Kas', 'Tiket Selesai'],
          daily.map((d) => [d.date, d.ticket_revenue, d.warung_revenue, d.other_revenue, d.total_in, d.total_out, d.profit, d.ticket_count]),
        ))
      }
      toast.success('CSV dibuat.')
    } catch (e) { toast.error(messageFromError(e)) } finally { setBusy(null) }
  }

  return (
    <Card className="flex flex-col gap-2 p-4">
      <p className="text-sm text-muted">CSV bisa disimpan ke Google Drive sebagai backup; database utama tetap Supabase.</p>
      <Button variant="secondary" className="w-full" disabled={busy !== null} onClick={() => void run('transactions')}>
        {busy === 'transactions' ? 'Menyiapkan…' : 'Ekspor semua transaksi'}
      </Button>
      <Button variant="secondary" className="w-full" disabled={busy !== null} onClick={() => void run('tickets')}>
        {busy === 'tickets' ? 'Menyiapkan…' : 'Riwayat tiket 30 hari'}
      </Button>
      <Button variant="secondary" className="w-full" disabled={busy !== null} onClick={() => void run('daily')}>
        {busy === 'daily' ? 'Menyiapkan…' : 'Laporan harian 30 hari'}
      </Button>
    </Card>
  )
}
