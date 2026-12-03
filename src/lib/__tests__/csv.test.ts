import { describe, expect, it } from 'vitest'
import { TRANSACTION_CSV_HEADERS, escapeCsvField, toCsv } from '@/lib/csv'

describe('csv', () => {
  it('menambahkan BOM UTF-8 dan CRLF', () => {
    const csv = toCsv(['A', 'B'], [['1', '2']])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('\r\n')
    expect(csv.endsWith('\r\n')).toBe(true)
  })

  it('memakai delimiter titik koma', () => {
    const csv = toCsv(['Tanggal', 'Nominal'], [['2026-05-15', 25000]])
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n')
    expect(lines[0]).toBe('Tanggal;Nominal')
    expect(lines[1]).toBe('2026-05-15;25000')
  })

  it('escape field yang mengandung delimiter, kutip, atau newline', () => {
    expect(escapeCsvField('a;b')).toBe('"a;b"')
    expect(escapeCsvField('kata "dua"')).toBe('"kata ""dua"""')
    expect(escapeCsvField('baris1\nbaris2')).toBe('"baris1\nbaris2"')
  })

  it('mencegah formula injection', () => {
    expect(escapeCsvField('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)")
    expect(escapeCsvField('+cmd')).toBe("'+cmd")
    expect(escapeCsvField('-1+1')).toBe("'-1+1")
    expect(escapeCsvField('@evil')).toBe("'@evil")
  })

  it('menghasilkan CSV transaksi dengan header yang benar', () => {
    const csv = toCsv(TRANSACTION_CSV_HEADERS, [
      ['2026-05-15', 'in', 'Tiket', 25000, 'catatan;aman', 'T-001', 12, 60, 25000, 25000, 'Admin', 'Admin', '', ''],
    ])
    const lines = csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n')
    expect(lines[0]).toBe(TRANSACTION_CSV_HEADERS.join(';'))
    expect(lines[1]).toContain('"catatan;aman"')
    expect(lines[1]).toContain(';25000;')
  })
})
