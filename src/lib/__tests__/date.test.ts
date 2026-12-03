import { describe, expect, it } from 'vitest'
import {
  currentMonthRange,
  daysAgoLabel,
  endOfDayISO,
  formatDateShort,
  formatTime,
  greeting,
  lastNDays,
  monthRange,
  startOfDayISO,
  toISODate,
  todayISO,
} from '@/lib/date'

describe('date (Asia/Jakarta)', () => {
  it('toISODate/todayISO menggunakan tanggal Jakarta', () => {
    // 2026-05-15 23:30 UTC = 2026-05-16 06:30 WIB
    const utcLate = new Date('2026-05-15T23:30:00Z')
    expect(toISODate(utcLate)).toBe('2026-05-16')
    expect(todayISO(utcLate)).toBe('2026-05-16')
  })

  it('startOfDayISO/endOfDayISO memakai offset +07:00', () => {
    expect(startOfDayISO('2026-05-16')).toBe('2026-05-16T00:00:00+07:00')
    expect(endOfDayISO('2026-05-16')).toBe('2026-05-16T23:59:59.999+07:00')
  })

  it('monthRange mengembalikan awal dan akhir bulan', () => {
    expect(monthRange('2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(monthRange('2024-02-10')).toEqual({ from: '2024-02-01', to: '2024-02-29' })
  })

  it('currentMonthRange berdasarkan waktu Jakarta', () => {
    const utcLate = new Date('2026-05-31T20:00:00Z') // 2026-06-01 WIB
    expect(currentMonthRange(utcLate)).toEqual({ from: '2026-06-01', to: '2026-06-30' })
  })

  it('lastNDays menghitung rentang inklusif', () => {
    expect(lastNDays(7, '2026-05-15')).toEqual({ from: '2026-05-09', to: '2026-05-15' })
    expect(lastNDays(1, '2026-05-15')).toEqual({ from: '2026-05-15', to: '2026-05-15' })
  })

  it('formatTime memformat waktu Jakarta', () => {
    expect(formatTime('2026-05-15T01:05:00Z')).toBe('08.05')
  })

  it('formatDateShort menampilkan tanggal lokal Indonesia', () => {
    expect(formatDateShort('2026-05-15')).toBe('15 Mei 2026')
  })

  it('daysAgoLabel relatif terhadap hari ini Jakarta', () => {
    const now = new Date('2026-05-15T10:00:00+07:00')
    expect(daysAgoLabel('2026-05-15', now)).toBe('Hari ini')
    expect(daysAgoLabel('2026-05-14', now)).toBe('Kemarin')
    expect(daysAgoLabel('2026-05-16', now)).toBe('Besok')
  })

  it('greeting mengikuti jam Jakarta', () => {
    expect(greeting(new Date('2026-05-15T01:00:00Z'))).toBe('Selamat pagi') // 08:00 WIB
    expect(greeting(new Date('2026-05-15T05:00:00Z'))).toBe('Selamat siang') // 12:00 WIB
    expect(greeting(new Date('2026-05-15T09:00:00Z'))).toBe('Selamat sore') // 16:00 WIB
    expect(greeting(new Date('2026-05-15T13:00:00Z'))).toBe('Selamat malam') // 20:00 WIB
  })
})
