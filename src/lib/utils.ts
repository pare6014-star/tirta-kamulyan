import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

export const MAX_AMOUNT = 999_999_999_999
export const MAX_NOTE = 120
export const MAX_NAME = 60

export function clampAmount(value: number): number {
  if (!Number.isFinite(value)) return 0
  const n = Math.trunc(value)
  if (n < 0) return 0
  if (n > MAX_AMOUNT) return MAX_AMOUNT
  return n
}
