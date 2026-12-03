import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { formatRupiah } from '@/lib/currency'
import { cn } from '@/lib/utils'
import type { MonthlyReportRow } from '@/types'

const MONTH_COUNT = 12

export interface MonthlyReportProps {
  year: number
  rows: MonthlyReportRow[]
  onYearChange: (year: number) => void
  loading: boolean
  error?: Error | null
  onRetry?: () => void
  className?: string
}

export function MonthlyReport({ year, rows, onYearChange, loading, error, onRetry, className }: MonthlyReportProps) {
  if (loading) {
    return (
      <Card className={className}>
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-9 w-40" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="space-y-2 rounded-control border border-line bg-canvas px-3 py-3">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-7 w-24" />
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
          title="Gagal memuat laporan bulanan"
          message={error instanceof Error ? error.message : 'Tidak dapat memuat laporan bulanan.'}
          onRetry={onRetry}
          className="py-8"
        />
      </Card>
    )
  }

  const byMonth = new Map<number, MonthlyReportRow>()
  for (const row of rows) {
    byMonth.set(row.month, row)
  }

  const monthRows = Array.from({ length: MONTH_COUNT }, (_, index) => {
    const month = index + 1
    const existing = byMonth.get(month)
    if (existing) {
      return existing
    }
    return { month, total_in: 0, total_out: 0, profit: 0, ticket_count: 0, avg_ticket: 0 }
  })

  return (
    <Card className={className}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-ink">Bulan {year}</h3>
          <p className="text-xs text-muted">Laba per bulan · rata-rata tiket per bulan</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="md" onClick={() => onYearChange(year - 1)}>
            Sebelumnya
          </Button>
          <Button variant="secondary" size="md" onClick={() => onYearChange(year + 1)}>
            Berikutnya
          </Button>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 lg:hidden">
        {monthRows.map((row) => {
          const rowTone = row.profit >= 0 ? ('teal' as const) : ('danger' as const)
          return (
            <div key={row.month} className="rounded-control border border-line bg-canvas px-3 py-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-ink">Bulan {row.month}</p>
                <p className={cn('text-sm font-bold tabular-nums', rowTone === 'teal' ? 'text-teal' : 'text-danger')}>{formatRupiah(row.profit)}</p>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] text-muted">Masuk</p>
                  <p className="text-xs font-semibold tabular-nums text-teal">{formatRupiah(row.total_in)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted">Keluar</p>
                  <p className="text-xs font-semibold tabular-nums text-danger">{formatRupiah(row.total_out)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted">Laba</p>
                  <p className={cn('text-xs font-semibold tabular-nums', rowTone === 'teal' ? 'text-teal' : 'text-danger')}>{formatRupiah(row.profit)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted">Tiket</p>
                  <p className="text-xs font-semibold tabular-nums text-ink">{String(row.ticket_count)}</p>
                </div>
                <div>
                  <p className="text-[11px] text-muted">Rata-rata Tiket</p>
                  <p className="text-xs font-semibold tabular-nums text-ink">{formatRupiah(row.avg_ticket)}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-4 hidden lg:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-line bg-canvas">
              <th scope="col" className="px-4 py-3 text-xs font-semibold text-muted">Bulan</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Total Masuk</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Total Keluar</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Laba</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Tiket</th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-semibold text-muted">Rata-rata Tiket</th>
            </tr>
          </thead>
          <tbody>
            {monthRows.map((row) => {
              const rowTone = row.profit >= 0 ? ('teal' as const) : ('danger' as const)
              return (
                <tr key={row.month} className="border-b border-line last:border-0">
                  <td className="px-4 py-3 font-medium text-ink">Bulan {row.month}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.total_in)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.total_out)}</td>
                  <td className={cn('px-4 py-3 text-right font-semibold tabular-nums', rowTone === 'teal' ? 'text-teal' : 'text-danger')}>{formatRupiah(row.profit)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{String(row.ticket_count)}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-ink">{formatRupiah(row.avg_ticket)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
