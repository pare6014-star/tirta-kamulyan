import { Ticket } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatRupiah } from '@/lib/currency'
import { formatDateShort, formatDuration } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { TicketReportRow } from '@/types'

export interface TicketReportProps {
  rows: TicketReportRow[]
  loading: boolean
  error?: Error | null
  onRetry?: () => void
  className?: string
}

interface TicketAmountRowProps {
  label: string
  value: string
  tone?: 'teal' | 'danger' | 'gold' | 'ink'
}

function TicketAmountRow({ label, value, tone = 'ink' }: TicketAmountRowProps) {
  const toneClass =
    tone === 'teal' ? 'text-teal' : tone === 'danger' ? 'text-danger' : tone === 'gold' ? 'text-gold' : 'text-ink'

  return (
    <div className="flex items-baseline justify-between gap-3">
      <p className="text-sm text-muted">{label}</p>
      <p className={cn('text-sm font-semibold tabular-nums', toneClass)}>{value}</p>
    </div>
  )
}

function TicketCard({ row }: { row: TicketReportRow }) {
  const avgTone = row.avg_ticket >= 0 ? ('teal' as const) : ('danger' as const)

  return (
    <Card padded className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-ink">{formatDateShort(row.date)}</p>
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-soft px-2.5 py-1 text-[11px] font-semibold text-teal">
          <Ticket className="h-3 w-3" aria-hidden="true" />
          {row.ticket_count} tiket
        </span>
      </div>

      <div className="flex flex-col gap-2 rounded-control border border-line bg-canvas p-3">
        <TicketAmountRow label="Pendapatan Tiket" value={formatRupiah(row.revenue)} />
        <TicketAmountRow label="Rata-rata Durasi" value={formatDuration(row.avg_duration_minutes)} tone="gold" />
        <TicketAmountRow label="Rata-rata Tiket" value={formatRupiah(row.avg_ticket)} tone={avgTone} />
      </div>
    </Card>
  )
}

export function TicketReport({ rows, loading, error, onRetry, className }: TicketReportProps) {
  if (loading) {
    return (
      <Card className={className}>
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2 rounded-control border border-line bg-canvas p-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-40" />
            </div>
          ))}
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card padded={false} className={className}>
        <ErrorState
          title="Gagal memuat laporan tiket"
          message={error instanceof Error ? error.message : 'Tidak dapat memuat laporan tiket.'}
          onRetry={onRetry}
          className="py-8"
        />
      </Card>
    )
  }

  const list = rows ?? []
  if (list.length === 0) {
    return (
      <Card padded={false} className={className}>
        <EmptyState
          icon={<Ticket className="h-6 w-6" aria-hidden="true" />}
          title="Belum ada tiket"
          description="Belum ada tiket selesai pada periode ini."
        />
      </Card>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-3 lg:hidden">
        {list.map((row) => (
          <TicketCard key={row.date} row={row} />
        ))}
      </div>

      <div className="hidden lg:block">
        <Card padded={false} className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-canvas">
                <th scope="col" className="px-4 py-3 text-xs font-semibold text-muted">Tanggal</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Tiket</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Pendapatan Tiket</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Rata-rata Durasi</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Rata-rata Tiket</th>
              </tr>
            </thead>
            <tbody>
              {list.map((row) => (
                <tr key={row.date} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 text-ink">{formatDateShort(row.date)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{String(row.ticket_count)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.revenue)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatDuration(row.avg_duration_minutes)}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{formatRupiah(row.avg_ticket)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </>
  )
}
