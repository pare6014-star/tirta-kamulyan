import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { MapPinOff } from 'lucide-react'
import type { PlaceView } from '@/services/ticketService'
import { SpotTile } from './SpotTile'
import { cn } from '@/lib/utils'

export interface SpotGridProps {
  places: PlaceView[]
  now: number
  onSelect: (place: PlaceView) => void
  onReset: () => void
  className?: string
}

export function SpotGrid({ places, now, onSelect, onReset, className }: SpotGridProps) {
  if (places.length === 0) {
    return (
      <EmptyState
        icon={<MapPinOff className="h-6 w-6" aria-hidden="true" />}
        title="Tidak ada tempat yang cocok."
        description="Ubah kata pencarian atau filter status tempat."
        action={
          <Button variant="secondary" onClick={onReset}>
            Reset filter
          </Button>
        }
      />
    )
  }

  return (
    <div
      className={cn('grid grid-cols-5 gap-2 lg:grid-cols-10', className)}
      role="list"
      aria-label="Peta tempat"
    >
      {places.map((place) => (
        <div role="listitem" key={place.spot.id}>
          <SpotTile place={place} now={now} onSelect={onSelect} />
        </div>
      ))}
    </div>
  )
}
