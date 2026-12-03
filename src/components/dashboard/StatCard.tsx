import type { ReactNode } from 'react'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { cn } from '@/lib/utils'

export interface StatCardProps {
  label: string
  value: ReactNode
  icon?: ReactNode
  detail?: ReactNode
  variant?: 'default' | 'teal'
  loading?: boolean
  className?: string
}

export function StatCard({
  label,
  value,
  icon,
  detail,
  variant = 'default',
  loading = false,
  className,
}: StatCardProps) {
  const teal = variant === 'teal'

  if (loading) {
    return (
      <Card className={cn(teal ? 'bg-teal border-teal' : '', className)} padded>
        <div className="space-y-3">
          <Skeleton className={cn('h-3 w-24', teal && 'bg-white/25')} />
          <Skeleton className={cn('h-9 w-40', teal && 'bg-white/25')} />
          <Skeleton className={cn('h-3 w-32', teal && 'bg-white/20')} />
        </div>
      </Card>
    )
  }

  return (
    <Card
      className={cn(
        teal ? 'bg-teal border-teal text-white' : 'text-ink',
        className,
      )}
      padded
    >
      <div className="flex items-start justify-between gap-3">
        <p className={cn('text-xs font-medium', teal ? 'text-white/80' : 'text-muted')}>
          {label}
        </p>
        {icon && (
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
              teal ? 'bg-white/15 text-white' : 'bg-teal-soft text-teal',
            )}
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
      </div>
      <div className={cn('mt-2 text-2xl font-bold leading-tight tabular-nums sm:text-[28px]', teal ? 'text-white' : 'text-ink')}>
        {value}
      </div>
      {detail && (
        <div className={cn('mt-2 text-xs', teal ? 'text-white/80' : 'text-muted')}>
          {detail}
        </div>
      )}
    </Card>
  )
}
