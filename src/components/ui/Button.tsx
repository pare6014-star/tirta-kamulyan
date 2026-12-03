import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'md' | 'lg' | 'icon'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  fullWidth?: boolean
  leftIcon?: ReactNode
}

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-teal text-white hover:bg-teal/90 active:bg-teal/95 shadow-sm',
  secondary: 'bg-surface text-ink border border-line hover:bg-canvas active:bg-line/40',
  ghost: 'bg-transparent text-ink hover:bg-line/40 active:bg-line/60',
  danger: 'bg-danger text-white hover:bg-danger/90 active:bg-danger/95',
}

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-11 px-4 py-2.5 text-sm gap-2',
  lg: 'min-h-12 px-5 py-3 text-sm font-semibold gap-2',
  icon: 'h-11 w-11 p-0 shrink-0',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    fullWidth = false,
    leftIcon,
    className,
    disabled,
    children,
    type = 'button',
    ...props
  },
  ref,
) {
  const isDisabled = disabled || loading
  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center rounded-control font-medium transition-colors duration-150',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
        'disabled:opacity-50 disabled:pointer-events-none select-none',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-[spin_0.8s_linear_infinite]" aria-hidden="true" /> : leftIcon}
      {children}
    </button>
  )
})
