import { Wifi, WifiOff } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface TopBarProps {
  title: string
  displayName?: string
  isOnline?: boolean
  rightSlot?: React.ReactNode
  className?: string
}

export function TopBar({ title, displayName, isOnline = true, rightSlot, className }: TopBarProps) {
  return (
    <header
      className={cn(
        'sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-canvas/95 px-4 backdrop-blur-sm lg:hidden',
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-semibold text-ink truncate leading-tight">{title}</h1>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {rightSlot}
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium',
            isOnline ? 'bg-teal-soft text-teal' : 'bg-danger/10 text-danger',
          )}
          aria-label={isOnline ? 'Online' : 'Offline'}
          title={isOnline ? 'Online' : 'Offline'}
        >
          {isOnline ? <Wifi className="h-3.5 w-3.5" aria-hidden="true" /> : <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />}
          <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
        </span>
        {displayName && (
          <div
            className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-soft text-teal text-sm font-semibold"
            aria-label={`Pengguna: ${displayName}`}
            title={displayName}
          >
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}
      </div>
    </header>
  )
}
