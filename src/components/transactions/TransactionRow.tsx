import { ArrowDownLeft, ArrowUpRight, Receipt, RotateCcw } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { formatRupiah } from '@/lib/currency'
import { cn } from '@/lib/utils'
import type { TransactionWithRelations } from '@/services/transactionService'

export interface TransactionRowProps {
  transaction: TransactionWithRelations
  onSelect: (transaction: TransactionWithRelations) => void
}

export function TransactionRow({ transaction, onSelect }: TransactionRowProps) {
  const isIncome = transaction.type === 'in'
  const isTicket = Boolean(transaction.ticket_id) || Boolean(transaction.category?.is_system)
  const isVoided = Boolean(transaction.voided_at)
  const categoryName = transaction.category?.name ?? 'Tanpa kategori'
  const officer =
    transaction.created_by_profile?.display_name ||
    transaction.created_by_profile?.username ||
    '—'
  const spotLabel = transaction.spot?.number ? ` · Tempat ${transaction.spot.number}` : ''

  return (
    <button
      type="button"
      onClick={() => onSelect(transaction)}
      className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal"
    >
      <span
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
          isTicket
            ? 'bg-gold/15 text-gold'
            : isIncome
              ? 'bg-teal-soft text-teal'
              : 'bg-danger/10 text-danger',
        )}
        aria-hidden="true"
      >
        {isTicket ? (
          <Receipt className="h-5 w-5" />
        ) : isIncome ? (
          <ArrowDownLeft className="h-5 w-5" />
        ) : (
          <ArrowUpRight className="h-5 w-5" />
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'truncate text-sm font-medium',
              isVoided ? 'text-muted line-through' : 'text-ink',
            )}
          >
            {categoryName}
          </span>
          {isTicket && <Badge tone="gold">Tiket</Badge>}
          {isVoided && (
            <Badge tone="danger">
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Dibatalkan
            </Badge>
          )}
        </span>
        {transaction.note.trim() && (
          <span className="mt-0.5 block truncate text-xs text-muted">{transaction.note}</span>
        )}
        <span className="mt-0.5 block truncate text-[11px] text-muted">
          oleh {officer}
          {spotLabel}
          {isVoided && transaction.void_reason ? ` · ${transaction.void_reason}` : ''}
        </span>
      </span>

      <span
        className={cn(
          'shrink-0 text-sm font-semibold tabular-nums',
          isVoided ? 'text-muted line-through' : isIncome ? 'text-teal' : 'text-danger',
        )}
      >
        {isIncome ? '+' : '−'} {formatRupiah(transaction.amount)}
      </span>
    </button>
  )
}
