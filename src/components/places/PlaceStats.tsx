import { Card } from '@/components/ui/Card'
import { Progress } from '@/components/ui/Progress'
import { cn } from '@/lib/utils'

export interface PlaceStatsProps {
  empty: number
  occupied: number
  inactive: number
  total: number
  ticketsToday: number
  className?: string
}

interface StatCellProps {
  label: string
  value: string
  hint?: string
  tone?: 'default' | 'teal' | 'danger' | 'muted'
}

function StatCell({ label, value, hint, tone = 'default' }: StatCellProps) {
  return (
    <Card padded={false} className="p-3.5">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p
        className={cn(
          'mt-1 text-2xl font-bold leading-none tabular-nums',
          tone === 'teal' && 'text-teal',
          tone === 'danger' && 'text-danger',
          tone === 'muted' && 'text-muted',
          tone === 'default' && 'text-ink',
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
    </Card>
  )
}

export function PlaceStats({
  empty,
  occupied,
  inactive,
  total,
  ticketsToday,
  className,
}: PlaceStatsProps) {
  const safeTotal = total > 0 ? total : 0
  const occupancy = safeTotal > 0 ? Math.round((occupied / safeTotal) * 100) : 0

  return (
    <div className={cn('grid grid-cols-2 gap-2 sm:gap-3', className)}>
      <StatCell label="Kosong" value={String(empty)} hint={`${inactive} nonaktif`} tone="default" />
      <StatCell label="Terisi" value={String(occupied)} hint={`dari ${safeTotal} tempat`} tone="teal" />
      <Card padded={false} className="p-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-medium text-muted">Okupansi</p>
          <p className="text-2xl font-bold leading-none tabular-nums text-ink">{occupancy}%</p>
        </div>
        <Progress value={occupied} max={safeTotal || 100} className="mt-3" />
        <p className="mt-1 text-[11px] text-muted tabular-nums">
          {occupied}/{safeTotal} tempat
        </p>
      </Card>
      <StatCell
        label="Tiket Hari Ini"
        value={String(ticketsToday)}
        hint="tiket masuk hari ini"
        tone="default"
      />
    </div>
  )
}
