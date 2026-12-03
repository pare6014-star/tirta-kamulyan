import { AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from './Button'
import { cn } from '@/lib/utils'

export interface ErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  className?: string
}

export function ErrorState({
  title = 'Terjadi kesalahan',
  message,
  onRetry,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center text-center py-10 px-4 gap-3', className)}
      role="alert"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-danger/10 text-danger">
        <AlertCircle className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="text-sm text-muted max-w-sm">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="md" onClick={onRetry} leftIcon={<RefreshCw className="h-4 w-4" />}>
          Coba lagi
        </Button>
      )}
    </div>
  )
}
