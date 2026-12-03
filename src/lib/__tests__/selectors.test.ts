import { describe, expect, it, vi } from 'vitest'

const { rpcMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: { rpc: rpcMock },
}))

import { fetchTicketReport } from '@/services/reportService'

// Domain helpers (pure formulas used by app/reporting)
function sumTotal(rows: Array<{ amount: number }>): number {
  return rows.reduce((acc, r) => acc + r.amount, 0)
}

function calcProfit(totalIn: number, totalOut: number): number {
  return totalIn - totalOut
}

function calcBalance(openingBalance: number, totalIn: number, totalOut: number): number {
  return openingBalance + totalIn - totalOut
}

function filterTransactions<T extends { type: 'in' | 'out'; voided: boolean; category: string }>(
  rows: T[],
  opts: { type?: 'in' | 'out'; category?: string; includeVoided?: boolean },
): T[] {
  return rows.filter((r) => {
    if (!opts.includeVoided && r.voided) return false
    if (opts.type && r.type !== opts.type) return false
    if (opts.category && r.category !== opts.category) return false
    return true
  })
}

function groupByDate<T extends { date: string }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>()
  for (const row of rows) {
    const list = map.get(row.date) ?? []
    list.push(row)
    map.set(row.date, list)
  }
  return map
}

describe('selectors/domain', () => {
  it('filter transaksi berdasarkan type/kategori dan mengabaikan void', () => {
    const rows = [
      { type: 'in' as const, voided: false, category: 'warung', amount: 10000 },
      { type: 'out' as const, voided: false, category: 'operasional', amount: 5000 },
      { type: 'in' as const, voided: true, category: 'warung', amount: 20000 },
      { type: 'in' as const, voided: false, category: 'tiket', amount: 25000 },
    ]

    expect(filterTransactions(rows, { type: 'in' })).toHaveLength(2)
    expect(filterTransactions(rows, { type: 'in', includeVoided: true })).toHaveLength(3)
    expect(filterTransactions(rows, { category: 'warung', includeVoided: true })).toHaveLength(2)
  })

  it('total, laba, saldo dihitung benar', () => {
    const ins = [{ amount: 25000 }, { amount: 15000 }]
    const outs = [{ amount: 10000 }]
    const totalIn = sumTotal(ins)
    const totalOut = sumTotal(outs)

    expect(totalIn).toBe(40000)
    expect(totalOut).toBe(10000)
    expect(calcProfit(totalIn, totalOut)).toBe(30000)
    expect(calcBalance(100000, totalIn, totalOut)).toBe(130000)
  })

  it('grup tanggal mengelompokkan baris per tanggal', () => {
    const rows = [
      { date: '2026-05-15', amount: 1 },
      { date: '2026-05-15', amount: 2 },
      { date: '2026-05-16', amount: 3 },
    ]
    const grouped = groupByDate(rows)
    expect(grouped.size).toBe(2)
    expect(grouped.get('2026-05-15')).toHaveLength(2)
    expect(grouped.get('2026-05-16')?.[0].amount).toBe(3)
  })

  it('fetchTicketReport (source) mengelompokkan tiket selesai per tanggal dan menghitung total/avg', async () => {
    rpcMock.mockResolvedValueOnce({
      data: [
        {
          ticket_id: 't1', code: 'T-1', spot_number: 1, customer_name: 'A', entered_at: '2026-05-15T08:00:00+07:00',
          exited_at: '2026-05-15T10:00:00+07:00', duration_minutes: 120, billable_hours: 2, rate_per_hour: 25000,
          total_amount: 50000, status: 'completed', created_by: 'u1', created_by_name: 'Admin', note: '', cancel_reason: null,
        },
        {
          ticket_id: 't2', code: 'T-2', spot_number: 2, customer_name: 'B', entered_at: '2026-05-15T09:00:00+07:00',
          exited_at: '2026-05-15T10:30:00+07:00', duration_minutes: 90, billable_hours: 2, rate_per_hour: 25000,
          total_amount: 50000, status: 'completed', created_by: 'u1', created_by_name: 'Admin', note: '', cancel_reason: null,
        },
        {
          ticket_id: 't3', code: 'T-3', spot_number: 3, customer_name: 'C', entered_at: '2026-05-16T08:00:00+07:00',
          exited_at: '2026-05-16T09:00:00+07:00', duration_minutes: 60, billable_hours: 1, rate_per_hour: 25000,
          total_amount: 25000, status: 'completed', created_by: 'u1', created_by_name: 'Admin', note: '', cancel_reason: null,
        },
        {
          ticket_id: 't4', code: 'T-4', spot_number: 4, customer_name: 'D', entered_at: '2026-05-16T08:00:00+07:00',
          exited_at: null, duration_minutes: null, billable_hours: null, rate_per_hour: 25000,
          total_amount: null, status: 'cancelled', created_by: 'u1', created_by_name: 'Admin', note: '', cancel_reason: 'tes',
        },
      ],
      error: null,
    })

    const report = await fetchTicketReport({ from: '2026-05-15', to: '2026-05-16' })
    expect(report).toHaveLength(2)
    expect(report[0]).toEqual({
      date: '2026-05-15',
      ticket_count: 2,
      revenue: 100000,
      avg_duration_minutes: 105,
      avg_ticket: 50000,
    })
    expect(report[1]).toEqual({
      date: '2026-05-16',
      ticket_count: 1,
      revenue: 25000,
      avg_duration_minutes: 60,
      avg_ticket: 25000,
    })
  })
})
