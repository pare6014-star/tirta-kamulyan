import { WifiOff } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface OfflineBannerProps {
  show: boolean
  className?: string
}

export function OfflineBanner({ show, className }: OfflineBannerProps) {
  if (!show) return null
  return (
    <div
      className={cn(
        'flex items-center justify-center gap-2 bg-ink text-surface px-4 py-2 text-sm',
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>Koneksi terputus. Data terakhir ditampilkan.</span>
    </div>
  )
}
