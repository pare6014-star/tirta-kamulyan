import { forwardRef, type InputHTMLAttributes, type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  containerClassName?: string
  rightSlot?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, containerClassName, className, id, rightSlot, required, ...props },
  ref,
) {
  const autoId = useId()
  const inputId = id ?? autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  return (
    <div className={cn('flex flex-col gap-1.5', containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {label}
          {required && <span className="text-danger ml-0.5">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full min-h-12 rounded-control border bg-surface px-3.5 py-3 text-base text-ink placeholder:text-muted/70',
            'transition-colors duration-150',
            'focus:outline-none focus:ring-2 focus:ring-teal/20 focus:border-teal',
            'disabled:bg-canvas disabled:text-muted disabled:cursor-not-allowed',
            error ? 'border-danger focus:ring-danger/20 focus:border-danger' : 'border-line',
            rightSlot && 'pr-12',
            className,
          )}
          {...props}
        />
        {rightSlot && (
          <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">{rightSlot}</div>
        )}
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="text-xs text-danger" role="status">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
})
