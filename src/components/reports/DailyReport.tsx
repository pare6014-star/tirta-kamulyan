import { CalendarDays } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatRupiah } from '@/lib/currency'
import { daysAgoLabel, formatDateShort } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { DailyReportRow } from '@/types'

export interface DailyReportProps {
  rows: DailyReportRow[]
  loading: boolean
  error?: Error | null
  onRetry?: () => void
  className?: string
}

interface DailyTotals {
  ticket_revenue: number
  warung_revenue: number
  other_revenue: number
  total_in: number
  total_out: number
  profit: number
  ticket_count: number
}

const EMPTY_TOTALS: DailyTotals = {
  ticket_revenue: 0,
  warung_revenue: 0,
  other_revenue: 0,
  total_in: 0,
  total_out: 0,
  profit: 0,
  ticket_count: 0,
}

function sumRows(rows: DailyReportRow[]): DailyTotals {
  return rows.reduce(
    (acc, row) => ({
      ticket_revenue: acc.ticket_revenue + row.ticket_revenue,
      warung_revenue: acc.warung_revenue + row.warung_revenue,
      other_revenue: acc.other_revenue + row.other_revenue,
      total_in: acc.total_in + row.total_in,
      total_out: acc.total_out + row.total_out,
      profit: acc.profit + row.profit,
      ticket_count: acc.ticket_count + row.ticket_count,
    }),
    EMPTY_TOTALS,
  )
}

interface AmountRowProps {
  label: string
  value: string
  tone?: 'teal' | 'danger' | 'gold' | 'ink'
}

function AmountRow({ label, value, tone = 'ink' }: AmountRowProps) {
  const toneClass =
    tone === 'teal' ? 'text-teal' : tone === 'danger' ? 'text-danger' : tone === 'gold' ? 'text-gold' : 'text-ink'

  return (
    <div className="flex items-baseline justify-between gap-3">
      <p className="text-sm text-muted">{label}</p>
      <p className={cn('text-sm font-semibold tabular-nums', toneClass)}>{value}</p>
    </div>
  )
}

function DailyCard({ row }: { row: DailyReportRow }) {
  const labaTone = row.profit >= 0 ? ('teal' as const) : ('danger' as const)

  return (
    <Card padded className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">{formatDateShort(row.date)}</p>
          <p className="text-xs text-muted">{daysAgoLabel(row.date)}</p>
        </div>
        <Badge tone={row.ticket_count > 0 ? 'teal' : 'muted'}>{row.ticket_count} tiket</Badge>
      </div>

      <div className="flex flex-col gap-2 rounded-control border border-line bg-canvas p-3">
        <AmountRow label="Pendapatan Tiket" value={formatRupiah(row.ticket_revenue)} />
        <AmountRow label="Warung" value={formatRupiah(row.warung_revenue)} />
        <AmountRow label="Masuk Lain" value={formatRupiah(row.other_revenue)} />
        <AmountRow label="Total Masuk" value={formatRupiah(row.total_in)} tone="teal" />
        <AmountRow label="Total Keluar" value={formatRupiah(row.total_out)} tone="danger" />
        <AmountRow label="Laba" value={formatRupiah(row.profit)} tone={labaTone} />
        <AmountRow label="Tiket" value={String(row.ticket_count)} tone="gold" />
      </div>
    </Card>
  )
}

export function DailyReport({ rows, loading, error, onRetry, className }: DailyReportProps) {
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
          title="Gagal memuat laporan harian"
          message={error instanceof Error ? error.message : 'Tidak dapat memuat laporan harian.'}
          onRetry={onRetry}
          className="py-8"
        />
      </Card>
    )
  }

  if (rows.length === 0) {
    return (
      <Card padded={false} className={className}>
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" aria-hidden="true" />}
          title="Belum ada data harian"
          description="Belum ada transaksi pada periode ini."
        />
      </Card>
    )
  }

  const totals = sumRows(rows)

  return (
    <>
      <div className="flex flex-col gap-3 lg:hidden">
        {rows.map((row) => (
          <DailyCard key={row.date} row={row} />
        ))}
      </div>

      <div className="hidden lg:block">
        <Card padded={false} className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line bg-canvas">
                <th scope="col" className="px-4 py-3 text-xs font-semibold text-muted">Tanggal</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Pendapatan Tiket</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Warung</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Masuk Lain</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Total Masuk</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Total Keluar</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Laba</th>
                <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Tiket</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.date} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 text-ink">{formatDateShort(row.date)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.ticket_revenue)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.warung_revenue)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.other_revenue)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.total_in)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.total_out)}</td>
                  <td className={cn('px-4 py-3 text-right font-semibold tabular-nums', row.profit >= 0 ? 'text-teal' : 'text-danger')}>
                    {formatRupiah(row.profit)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{String(row.ticket_count)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-canvas">
                <td className="px-4 py-3 text-sm font-semibold text-ink">Total</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{formatRupiah(totals.ticket_revenue)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{formatRupiah(totals.warung_revenue)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{formatRupiah(totals.other_revenue)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{formatRupiah(totals.total_in)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{formatRupiah(totals.total_out)}</td>
                <td className={cn('px-4 py-3 text-right font-semibold tabular-nums', totals.profit >= 0 ? 'text-teal' : 'text-danger')}>{formatRupiah(totals.profit)}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-ink">{String(totals.ticket_count)}</td>
              </tr>
            </tfoot>
          </table>
        </Card>
      </div>
    </>
  )
}
