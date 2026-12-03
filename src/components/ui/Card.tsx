import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean
}

export function Card({ padded = true, className, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'bg-surface rounded-card border border-line shadow-card',
        padded && 'p-4 sm:p-5',
        className,
      )}
      {...props}
    />
  )
}
