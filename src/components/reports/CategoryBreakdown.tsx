import { TrendingDown, TrendingUp } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatRupiah } from '@/lib/currency'
import { cn } from '@/lib/utils'
import type { CategoryReportRow } from '@/types'

export interface CategoryBreakdownProps {
  rows: CategoryReportRow[]
  loading: boolean
  error?: Error | null
  onRetry?: () => void
  className?: string
}

interface CategoryGroup {
  key: 'in' | 'out'
  title: string
  rows: CategoryReportRow[]
  barClass: string
}

interface CategoryBarProps {
  name: string
  total: number
  count: number
  max: number
  barClass: string
}

function CategoryBar({ name, total, count, max, barClass }: CategoryBarProps) {
  const percent = max > 0 ? Math.max(0, (total / max) * 100) : 0

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-medium text-ink">{name}</p>
        <p className="shrink-0 text-sm font-semibold tabular-nums text-ink">{formatRupiah(total)}</p>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-canvas border border-line">
        <div className={cn('h-full rounded-full', barClass)} style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs text-muted">{count} transaksi</p>
    </div>
  )
}

export function CategoryBreakdown({ rows, loading, error, onRetry, className }: CategoryBreakdownProps) {
  if (loading) {
    return (
      <Card className={className}>
        <div className="flex flex-col gap-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-2 rounded-control border border-line bg-canvas p-3">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-2 w-full" />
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
          title="Gagal memuat kategori"
          message={error instanceof Error ? error.message : 'Tidak dapat memuat kategori laporan.'}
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
          icon={<TrendingUp className="h-6 w-6" aria-hidden="true" />}
          title="Belum ada kategori"
          description="Belum ada transaksi pada periode ini."
        />
      </Card>
    )
  }

  const income = list.filter((row) => row.type === 'in').sort((a, b) => b.total - a.total)
  const expense = list.filter((row) => row.type === 'out').sort((a, b) => b.total - a.total)

  const groups: CategoryGroup[] = [
    { key: 'in', title: 'Kategori Masuk', rows: income, barClass: 'bg-teal' },
    { key: 'out', title: 'Kategori Keluar', rows: expense, barClass: 'bg-danger' },
  ]

  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => {
        const max = group.rows.reduce((acc, row) => Math.max(acc, row.total), 0)

        return (
          <Card key={group.key} padded={false}>
            <div className="px-4 pt-4 pb-2 sm:px-5 sm:pt-5">
              <div className="flex items-center gap-2">
                {group.key === 'in' ? (
                  <TrendingUp className="h-4 w-4 text-teal" aria-hidden="true" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-danger" aria-hidden="true" />
                )}
                <h3 className="text-sm font-semibold text-ink">{group.title}</h3>
              </div>
            </div>
            <div className="flex flex-col gap-4 px-4 pb-4 sm:px-5 sm:pb-5">
              {group.rows.length === 0 ? (
                <p className="text-sm text-muted">Tidak ada kategori pada periode ini.</p>
              ) : (
                group.rows.map((row) => (
                  <CategoryBar key={row.category_id} name={row.name} total={row.total} count={row.count} max={max} barClass={group.barClass} />
                ))
              )}
            </div>
          </Card>
        )
      })}
    </div>
  )
}
