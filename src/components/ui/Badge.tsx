import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

type BadgeTone = 'teal' | 'danger' | 'gold' | 'muted' | 'neutral'

const tones: Record<BadgeTone, string> = {
  teal: 'bg-teal-soft text-teal',
  danger: 'bg-danger/10 text-danger',
  gold: 'bg-gold/15 text-gold',
  muted: 'bg-line/60 text-muted',
  neutral: 'bg-canvas text-ink border border-line',
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
}

export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none whitespace-nowrap',
        tones[tone],
        className,
      )}
      {...props}
    />
  )
}
