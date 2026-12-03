import { useMemo } from 'react'
import { CalendarDays, ReceiptText } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatRupiah } from '@/lib/currency'
import { daysAgoLabel, formatDateShort } from '@/lib/date'
import type { TransactionWithRelations } from '@/services/transactionService'
import { TransactionRow } from './TransactionRow'
import { cn } from '@/lib/utils'

export interface TransactionListProps {
  transactions: TransactionWithRelations[]
  loading: boolean
  errorMessage: string | null
  onRetry: () => void
  onSelect: (transaction: TransactionWithRelations) => void
  hasMore: boolean
  loadingMore?: boolean
  onLoadMore: () => void
  onAdd?: () => void
  className?: string
}

interface TransactionGroup {
  date: string
  items: TransactionWithRelations[]
  totalIn: number
  totalOut: number
}

export function TransactionList({
  transactions,
  loading,
  errorMessage,
  onRetry,
  onSelect,
  hasMore,
  loadingMore = false,
  onLoadMore,
  onAdd,
  className,
}: TransactionListProps) {
  const groups = useMemo<TransactionGroup[]>(() => {
    const map = new Map<string, TransactionGroup>()
    for (const transaction of transactions) {
      let group = map.get(transaction.date)
      if (!group) {
        group = { date: transaction.date, items: [], totalIn: 0, totalOut: 0 }
        map.set(transaction.date, group)
      }
      group.items.push(transaction)
      if (transaction.type === 'in') group.totalIn += transaction.amount
      else group.totalOut += transaction.amount
    }
    return Array.from(map.values())
  }, [transactions])

  if (loading) {
    return (
      <div className={cn('space-y-4', className)} aria-busy="true" aria-label="Memuat transaksi">
        {[0, 1].map((group) => (
          <div key={group} className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <div className="space-y-2 rounded-card border border-line bg-surface p-3">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center gap-3 py-1">
                  <Skeleton className="h-11 w-11 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (errorMessage) {
    return <ErrorState message={errorMessage} onRetry={onRetry} className={className} />
  }

  if (groups.length === 0) {
    return (
      <EmptyState
        className={className}
        icon={<ReceiptText className="h-6 w-6" aria-hidden="true" />}
        title="Belum ada transaksi."
        description="Catat uang masuk atau keluar agar saldo dan laba kas terisi."
        action={
          onAdd ? (
            <Button onClick={onAdd} size="md">
              Catat Transaksi
            </Button>
          ) : undefined
        }
      />
    )
  }

  return (
    <div className={cn('space-y-4', className)}>
      {groups.map((group) => (
        <section key={group.date} className="space-y-1.5" aria-label={daysAgoLabel(group.date)}>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-0.5">
            <div className="flex min-w-0 items-center gap-2">
              <CalendarDays className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
              <h3 className="truncate text-sm font-semibold text-ink">{daysAgoLabel(group.date)}</h3>
              <span className="text-xs text-muted">{formatDateShort(group.date)}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-[11px] tabular-nums">
              {group.totalIn > 0 && (
                <span className="text-teal">Masuk {formatRupiah(group.totalIn)}</span>
              )}
              {group.totalOut > 0 && (
                <span className="text-danger">Keluar {formatRupiah(group.totalOut)}</span>
              )}
            </div>
          </div>

          <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {group.items.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
                onSelect={onSelect}
              />
            ))}
          </div>
        </section>
      ))}

      {hasMore && (
        <Button
          variant="secondary"
          fullWidth
          onClick={onLoadMore}
          loading={loadingMore}
        >
          Muat lebih banyak
        </Button>
      )}
    </div>
  )
}
