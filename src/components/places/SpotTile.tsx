import { memo } from 'react'
import { AlertTriangle, Lock } from 'lucide-react'
import { calculateBill } from '@/lib/billing'
import { cn } from '@/lib/utils'
import type { PlaceView } from '@/services/ticketService'

export interface SpotTileProps {
  place: PlaceView
  now: number
  onSelect: (place: PlaceView) => void
}

function compactDuration(minutes: number): string {
  const total = Math.max(0, Math.trunc(minutes))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}j`
  return `${h}j ${m}m`
}

function buildLabel(place: PlaceView, now: number): string {
  const number = place.spot.number
  if (place.status === 'inactive') return `Tempat ${number}, nonaktif`
  if (place.status === 'occupied' && place.ticket) {
    const bill = calculateBill(place.ticket.rate_per_hour, place.ticket.entered_at, now)
    const name = place.ticket.customer_name.trim()
    const who = name ? `, ${name}` : ''
    return `Tempat ${number}, terisi${who}, durasi ${compactDuration(bill.durationMinutes)}`
  }
  return `Tempat ${number}, kosong`
}

function SpotTileBase({ place, now, onSelect }: SpotTileProps) {
  const { spot, ticket, status } = place
  const bill = status === 'occupied' && ticket
    ? calculateBill(ticket.rate_per_hour, ticket.entered_at, now)
    : null
  const overTwelveHours = Boolean(bill && bill.durationSeconds >= 12 * 3600)
  const customerName = ticket?.customer_name.trim() ?? ''

  return (
    <button
      type="button"
      onClick={() => onSelect(place)}
      aria-label={buildLabel(place, now)}
      className={cn(
        'relative flex aspect-square min-h-14 w-full flex-col items-center justify-center gap-0.5',
        'rounded-control border p-1 text-center transition-colors duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
        status === 'occupied' && 'border-teal bg-teal text-white',
        status === 'empty' && 'border-line bg-surface text-ink hover:border-teal/60 hover:bg-teal-soft/40',
        status === 'inactive' && 'border-line bg-canvas text-muted',
      )}
    >
      <span className="text-lg font-bold leading-none tabular-nums">{spot.number}</span>

      {status === 'occupied' && bill && (
        <>
          {customerName && (
            <span className="w-full truncate px-0.5 text-[10px] font-medium leading-tight text-white/90">
              {customerName}
            </span>
          )}
          <span className="text-[10px] leading-none tabular-nums text-white/80">
            {compactDuration(bill.durationMinutes)}
          </span>
        </>
      )}

      {status === 'empty' && (
        <span className="text-[10px] leading-none text-muted">kosong</span>
      )}

      {status === 'inactive' && (
        <Lock className="h-3 w-3" aria-hidden="true" />
      )}

      {overTwelveHours && (
        <span className="absolute right-0.5 top-0.5 text-gold" aria-hidden="true">
          <AlertTriangle className="h-3 w-3" />
        </span>
      )}
    </button>
  )
}

export const SpotTile = memo(SpotTileBase)
