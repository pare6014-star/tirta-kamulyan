import { useMemo, useState } from 'react'
import { CalendarDays, History } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { calculateBill } from '@/lib/billing'
import { formatRupiah } from '@/lib/currency'
import { daysAgoLabel, formatDateShort, formatDuration, formatTime, toISODate } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { Ticket } from '@/types'

type HistoryFilter = 'all' | 'active' | 'completed' | 'cancelled'

export interface TicketHistoryListProps {
  tickets: Ticket[]
  loading: boolean
  errorMessage: string | null
  onRetry: () => void
  onSelect: (ticket: Ticket) => void
  now: number
  className?: string
}

const FILTER_OPTIONS: Array<{ value: HistoryFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'active', label: 'Aktif' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Dibatalkan' },
]

function statusBadge(ticket: Ticket) {
  if (ticket.status === 'active') return <Badge tone="teal">Aktif</Badge>
  if (ticket.status === 'completed') return <Badge tone="neutral">Selesai</Badge>
  return <Badge tone="danger">Dibatalkan</Badge>
}

export function TicketHistoryList({
  tickets,
  loading,
  errorMessage,
  onRetry,
  onSelect,
  now,
  className,
}: TicketHistoryListProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all')

  const groups = useMemo(() => {
    const filtered =
      filter === 'all' ? tickets : tickets.filter((ticket) => ticket.status === filter)
    const map = new Map<string, Ticket[]>()
    for (const ticket of filtered) {
      const key = toISODate(new Date(ticket.entered_at))
      const list = map.get(key)
      if (list) list.push(ticket)
      else map.set(key, [ticket])
    }
    return Array.from(map, ([date, items]) => ({ date, items }))
  }, [tickets, filter])

  if (loading) {
    return (
      <div className={cn('space-y-4', className)} aria-busy="true" aria-label="Memuat riwayat tiket">
        {[0, 1].map((group) => (
          <div key={group} className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <div className="space-y-2 rounded-card border border-line bg-surface p-3">
              {[0, 1, 2].map((row) => (
                <div key={row} className="flex items-center gap-3 py-1">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-4 w-16" />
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

  return (
    <div className={cn('space-y-3', className)}>
      <div
        className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter riwayat tiket"
      >
        {FILTER_OPTIONS.map((option) => {
          const active = option.value === filter
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(option.value)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium',
                'transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                active
                  ? 'border-teal bg-teal text-white'
                  : 'border-line bg-surface text-muted hover:bg-canvas hover:text-ink',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>

      {groups.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" aria-hidden="true" />}
          title="Belum ada riwayat tiket."
          description={
            filter === 'all'
              ? 'Tiket yang dibuat akan muncul di sini.'
              : 'Tidak ada tiket dengan status ini.'
          }
        />
      ) : (
        groups.map((group) => (
          <section key={group.date} className="space-y-1.5" aria-label={daysAgoLabel(group.date)}>
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex min-w-0 items-center gap-2">
                <CalendarDays className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                <h3 className="truncate text-sm font-semibold text-ink">{daysAgoLabel(group.date)}</h3>
                <span className="text-xs text-muted">{formatDateShort(group.date)}</span>
              </div>
              <span className="shrink-0 text-xs tabular-nums text-muted">
                {group.items.length} tiket
              </span>
            </div>

            <div className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
              {group.items.map((ticket) => {
                const duration =
                  ticket.duration_minutes ??
                  (ticket.status === 'active'
                    ? calculateBill(ticket.rate_per_hour, ticket.entered_at, now).durationMinutes
                    : null)
                const spotNumber = ticket.spot?.number
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => onSelect(ticket)}
                    className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-teal"
                  >
                    <div className="flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-control bg-canvas text-ink">
                      <span className="text-[10px] leading-none text-muted">No.</span>
                      <span className="text-sm font-bold leading-tight tabular-nums">
                        {spotNumber ?? '—'}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium text-ink">
                          {ticket.customer_name.trim() || 'Tanpa nama'}
                        </p>
                        {statusBadge(ticket)}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                        {ticket.code}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Masuk {formatTime(ticket.entered_at)}
                        {ticket.exited_at ? ` · Keluar ${formatTime(ticket.exited_at)}` : ''}
                        {duration != null ? ` · ${formatDuration(duration)}` : ''}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums text-ink">
                        {ticket.total_amount ? formatRupiah(ticket.total_amount) : '—'}
                      </p>
                      <p className="text-[11px] text-muted">
                        {ticket.billable_hours ? `${ticket.billable_hours} jam` : 'Berjalan'}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>
        ))
      )}
    </div>
  )
}
