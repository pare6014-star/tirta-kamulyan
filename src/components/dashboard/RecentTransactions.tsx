import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, ReceiptText } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { EmptyState } from '@/components/ui/EmptyState'
import { useTransactions } from '@/queries/useTransactions'
import { currentMonthRange, formatDateShort } from '@/lib/date'
import { formatRupiah } from '@/lib/currency'
import { cn } from '@/lib/utils'
import type { TransactionWithRelations } from '@/services/transactionService'

function TransactionRow({ tx }: { tx: TransactionWithRelations }) {
  const isIn = tx.type === 'in'
  const Icon = isIn ? ArrowDownLeft : ArrowUpRight
  const who = tx.created_by_profile?.display_name || tx.created_by_profile?.username || 'Pengguna'
  const category = tx.category?.name ?? 'Kategori'

  return (
    <div className="flex items-start gap-3 py-3">
      <span
        className={cn(
          'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
          isIn ? 'bg-teal-soft text-teal' : 'bg-danger/10 text-danger',
        )}
        aria-hidden="true"
      >
        <Icon className="h-4 w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink truncate">{category}</p>
            {tx.note ? (
              <p className="text-xs text-muted truncate mt-0.5">{tx.note}</p>
            ) : null}
          </div>
          <p
            className={cn(
              'shrink-0 text-sm font-semibold tabular-nums',
              isIn ? 'text-teal' : 'text-danger',
            )}
          >
            {isIn ? '+' : '-'}{formatRupiah(tx.amount)}
          </p>
        </div>
        <div className="mt-1 flex items-center justify-between gap-3 text-[11px] text-muted">
          <span className="truncate min-w-0">oleh {who}</span>
          <span className="shrink-0 tabular-nums">{formatDateShort(tx.date)}</span>
        </div>
      </div>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="flex items-start gap-3 py-3">
          <Skeleton className="h-9 w-9 rounded-full shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex justify-between gap-3">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-3 w-36" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function RecentTransactions() {
  const range = useMemo(() => currentMonthRange(), [])
  const { data, isLoading, isError, error, refetch } = useTransactions({
    ...range,
    limit: 5,
  })

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2 sm:px-5 sm:pt-5">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink">Transaksi Terbaru</h3>
          <p className="text-xs text-muted mt-0.5">Bulan ini</p>
        </div>
        <Link
          to="/transaksi"
          className="inline-flex min-h-11 shrink-0 items-center rounded-control px-2 text-sm font-medium text-teal hover:bg-teal-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
        >
          Lihat semua
        </Link>
      </div>

      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
        {isLoading ? (
          <ListSkeleton />
        ) : isError ? (
          <ErrorState
            title="Gagal memuat transaksi"
            message={error instanceof Error ? error.message : 'Tidak dapat memuat transaksi terbaru.'}
            onRetry={() => { void refetch() }}
            className="py-8"
          />
        ) : !data || data.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="h-6 w-6" />}
            title="Belum ada transaksi"
            description="Transaksi bulan ini akan muncul di sini."
            action={
              <Link to="/transaksi?action=new" className="inline-flex min-h-11 items-center justify-center rounded-control border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-canvas active:bg-line/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal">
                Catat transaksi
              </Link>
            }
            className="py-8"
          />
        ) : (
          <div className="divide-y divide-line">
            {data.slice(0, 5).map((tx) => (
              <TransactionRow key={tx.id} tx={tx} />
            ))}
          </div>
        )}
      </div>
    </Card>
  )
}


