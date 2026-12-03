const BOM = String.fromCharCode(0xFEFF)
const CRLF = '\r\n'

export type CsvValue = string | number | null | undefined | boolean

function sanitizeCsvField(value: string): string {
  // Cegah formula injection di Excel: field berbahaya diberi prefix kutip.
  if (/^[=+\-@]/.test(value)) return `'${value}`
  return value
}

export function escapeCsvField(value: CsvValue): string {
  let s: string
  if (value === null || value === undefined) s = ''
  else if (typeof value === 'boolean') s = value ? 'true' : 'false'
  else if (typeof value === 'number') s = Number.isFinite(value) ? String(value) : ''
  else s = String(value)

  s = sanitizeCsvField(s)
  if (/[;"\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function toCsv(headers: string[], rows: CsvValue[][]): string {
  const lines = [headers.map(escapeCsvField).join(';')]
  for (const row of rows) lines.push(row.map(escapeCsvField).join(';'))
  return BOM + lines.join(CRLF) + CRLF
}

export function csvFilename(prefix: string, dateISO: string): string {
  return `tirta-kamulyan-${prefix}-${dateISO}.csv`
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export const TRANSACTION_CSV_HEADERS = [
  'Tanggal', 'Jenis', 'Kategori', 'Nominal', 'Catatan', 'Kode Tiket', 'Tempat',
  'Durasi (menit)', 'Tarif per Jam', 'Total Tiket', 'Dicatat Oleh', 'Diubah Oleh',
  'Dibatalkan Oleh', 'Alasan Batal',
]
