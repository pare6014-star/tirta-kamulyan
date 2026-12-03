import { describe, expect, it } from 'vitest'
import { formatCurrencyInput, formatRupiah, formatRupiahPlain, parseCurrency } from '@/lib/currency'

describe('currency', () => {
  it('formatRupiah memformat rupiah tanpa desimal', () => {
    expect(formatRupiah(25_000)).toBe('Rp 25.000')
    expect(formatRupiah(0)).toBe('Rp 0')
    expect(formatRupiah(1_500_000)).toBe('Rp 1.500.000')
  })

  it('formatRupiahPlain memformat angka dengan pemisah ribuan', () => {
    expect(formatRupiahPlain(25_000)).toBe('25.000')
    expect(formatRupiahPlain(0)).toBe('0')
  })

  it('parseCurrency mengambil digit saja', () => {
    expect(parseCurrency('Rp 25.000')).toBe(25000)
    expect(parseCurrency('1.500.000')).toBe(1500000)
    expect(parseCurrency('025')).toBe(25)
  })

  it('parseCurrency mengembalikan 0 untuk kosong/huruf/tanpa digit', () => {
    expect(parseCurrency('')).toBe(0)
    expect(parseCurrency('abc')).toBe(0)
    expect(parseCurrency('Rp -')).toBe(0)
  })

  it('parseCurrency menangani batas maksimum nominal', () => {
    expect(parseCurrency('999999999999')).toBe(999_999_999_999)
    expect(parseCurrency('1.000.000.000.000')).toBe(1_000_000_000_000)
  })

  it('formatCurrencyInput kosong untuk 0/negatif/invalid', () => {
    expect(formatCurrencyInput(0)).toBe('')
    expect(formatCurrencyInput(-1)).toBe('')
    expect(formatCurrencyInput(Number.NaN)).toBe('')
    expect(formatCurrencyInput(25_000)).toBe('25.000')
  })
})
