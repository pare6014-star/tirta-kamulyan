const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
})

export function formatRupiah(amount: number): string {
  const n = Number.isFinite(amount) ? Math.trunc(amount) : 0
  return rupiahFormatter.format(n).replace(/\s/g, ' ')
}

export function formatRupiahPlain(amount: number): string {
  const n = Number.isFinite(amount) ? Math.trunc(amount) : 0
  return n.toLocaleString('id-ID')
}

export function parseCurrency(input: string): number {
  if (typeof input !== 'string') return 0
  const digits = input.replace(/[^\d]/g, '')
  if (!digits) return 0
  const n = Number.parseInt(digits, 10)
  if (!Number.isFinite(n)) return 0
  return n
}

export function formatCurrencyInput(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return ''
  return Math.trunc(amount).toLocaleString('id-ID')
}
