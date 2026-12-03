import { describe, expect, it } from 'vitest'
import { calculateBill } from '@/lib/billing'

const RATE = 25_000
const ENTERED = '2026-05-15T08:00:00+07:00'
const enteredMs = Date.parse(ENTERED)

describe('calculateBill', () => {
  it('0 detik -> 1 jam minimal', () => {
    const bill = calculateBill(RATE, ENTERED, enteredMs)
    expect(bill.durationSeconds).toBe(0)
    expect(bill.durationMinutes).toBe(0)
    expect(bill.billableHours).toBe(1)
    expect(bill.total).toBe(25_000)
  })

  it('59 menit -> 1 jam', () => {
    const now = enteredMs + 59 * 60 * 1000
    const bill = calculateBill(RATE, ENTERED, now)
    expect(bill.durationSeconds).toBe(59 * 60)
    expect(bill.durationMinutes).toBe(59)
    expect(bill.billableHours).toBe(1)
    expect(bill.total).toBe(25_000)
  })

  it('60 menit tepat -> 1 jam', () => {
    const now = enteredMs + 60 * 60 * 1000
    const bill = calculateBill(RATE, ENTERED, now)
    expect(bill.durationSeconds).toBe(3600)
    expect(bill.durationMinutes).toBe(60)
    expect(bill.billableHours).toBe(1)
    expect(bill.total).toBe(25_000)
  })

  it('60 menit 1 detik -> 2 jam', () => {
    const now = enteredMs + 60 * 60 * 1000 + 1000
    const bill = calculateBill(RATE, ENTERED, now)
    expect(bill.durationSeconds).toBe(3601)
    expect(bill.durationMinutes).toBe(60)
    expect(bill.billableHours).toBe(2)
    expect(bill.total).toBe(50_000)
  })

  it('2 jam 25 menit -> 3 jam', () => {
    const now = enteredMs + (2 * 60 + 25) * 60 * 1000
    const bill = calculateBill(RATE, ENTERED, now)
    expect(bill.durationMinutes).toBe(145)
    expect(bill.billableHours).toBe(3)
    expect(bill.total).toBe(75_000)
  })
})
