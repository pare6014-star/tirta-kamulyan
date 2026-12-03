import { Link } from 'react-router-dom'
import { ArrowRight, MapPin } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Progress } from '@/components/ui/Progress'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { usePlaces } from '@/queries/usePlaces'
import { useNow } from '@/hooks/useNow'
import { calculateBill } from '@/lib/billing'
import { formatRupiah } from '@/lib/currency'

export function OccupancyCard() {
  const { data: places, isLoading, isError, error, refetch } = usePlaces()
  const now = useNow(30_000)

  if (isLoading) {
    return (
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-2 w-full" />
        <Skeleton className="h-4 w-40" />
      </Card>
    )
  }

  if (isError) {
    return (
      <Card padded={false}>
        <ErrorState
          title="Gagal memuat okupansi"
          message={error instanceof Error ? error.message : 'Tidak dapat memuat data tempat.'}
          onRetry={() => { void refetch() }}
          className="py-8"
        />
      </Card>
    )
  }

  const list = places ?? []
  const total = list.length
  const occupied = list.filter((p) => p.status === 'occupied').length
  const estimate = list.reduce((sum, p) => {
    if (p.status !== 'occupied' || !p.ticket) return sum
    return sum + calculateBill(p.ticket.rate_per_hour, p.ticket.entered_at, now).total
  }, 0)

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal" aria-hidden="true">
            <MapPin className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink">Okupansi</p>
            <p className="text-xs text-muted">Tempat terisi saat ini</p>
          </div>
        </div>
        <Link
          to="/tempat"
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-control px-2 text-sm font-medium text-teal hover:bg-teal-soft/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
        >
          Lihat Tempat
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div>
        <p className="text-2xl font-bold tabular-nums text-ink">
          {occupied}<span className="text-muted font-semibold">/{total}</span>
        </p>
        <p className="text-xs text-muted mt-0.5">tempat terisi</p>
      </div>

      <Progress value={occupied} max={total || 100} label="Okupansi" />

      <div className="flex items-center justify-between gap-3 rounded-control bg-canvas px-3 py-2.5 border border-line">
        <span className="text-xs text-muted min-w-0">Belum dibayar (estimasi)</span>
        <span className="text-sm font-semibold tabular-nums text-ink shrink-0">{formatRupiah(estimate)}</span>
      </div>
    </Card>
  )
}
