import { forwardRef, type ChangeEvent } from 'react'
import { Input, type InputProps } from './Input'
import { formatCurrencyInput, parseCurrency } from '@/lib/currency'
import { MAX_AMOUNT } from '@/lib/utils'

export interface CurrencyInputProps extends Omit<InputProps, 'value' | 'onChange' | 'type' | 'inputMode'> {
  value: number
  onValueChange: (value: number) => void
  max?: number
}

export const CurrencyInput = forwardRef<HTMLInputElement, CurrencyInputProps>(function CurrencyInput(
  { value, onValueChange, max = MAX_AMOUNT, ...props },
  ref,
) {
  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const next = parseCurrency(e.target.value)
    onValueChange(Math.min(next, max))
  }

  return (
    <Input
      ref={ref}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formatCurrencyInput(value)}
      onChange={handleChange}
      placeholder="0"
      className="tabular-nums"
      {...props}
    />
  )
})
