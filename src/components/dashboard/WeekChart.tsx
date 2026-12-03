import { useMemo } from 'react'
import { BarChart3 } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { EmptyState } from '@/components/ui/EmptyState'
import { useDailyReport } from '@/queries/useReports'
import { formatRupiah } from '@/lib/currency'
import { formatDateShort, lastNDays, shortDayName, todayISO } from '@/lib/date'
import type { DailyReportRow } from '@/types'

interface DayPoint {
  date: string
  label: string
  total_in: number
  total_out: number
  profit: number
}

function buildDays(rows: DailyReportRow[] | undefined): DayPoint[] {
  const end = todayISO()
  const { from } = lastNDays(7, end)
  const map = new Map<string, DailyReportRow>()
  for (const r of rows ?? []) map.set(r.date, r)

  const points: DayPoint[] = []
  const [fy, fm, fd] = from.split('-').map(Number)
  for (let i = 0; i < 7; i++) {
    const d = new Date(Date.UTC(fy, fm - 1, fd + i))
    const iso = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
    const row = map.get(iso)
    points.push({
      date: iso,
      label: shortDayName(iso),
      total_in: row?.total_in ?? 0,
      total_out: row?.total_out ?? 0,
      profit: row?.profit ?? 0,
    })
  }
  return points
}

function ChartSvg({ days }: { days: DayPoint[] }) {
  const W = 700
  const H = 280
  const padL = 8
  const padR = 8
  const padT = 16
  const padB = 32
  const innerW = W - padL - padR
  const innerH = H - padT - padB

  const maxVal = Math.max(1, ...days.map((d) => Math.max(d.total_in, d.total_out, d.profit)))
  const minVal = Math.min(0, ...days.map((d) => Math.min(0, d.profit)))
  const range = maxVal - minVal || 1
  const yFor = (v: number) => padT + innerH - ((v - minVal) / range) * innerH
  const zeroY = yFor(0)

  const groupW = innerW / days.length
  const barW = Math.min(22, groupW * 0.22)
  const gap = Math.min(6, groupW * 0.06)

  const aria = `Grafik 7 hari terakhir. ${days
    .map((d) => `${d.label}: masuk ${formatRupiah(d.total_in)}, keluar ${formatRupiah(d.total_out)}, laba ${formatRupiah(d.profit)}`)
    .join('. ')}.`

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        role="img"
        aria-label={aria}
      >
        <line x1={padL} y1={zeroY} x2={W - padR} y2={zeroY} stroke="#E6E8E2" strokeWidth="1" />

        {days.map((d, i) => {
          const cx = padL + groupW * i + groupW / 2
          const inH = Math.max(0, ((d.total_in) / range) * innerH)
          const outH = Math.max(0, ((d.total_out) / range) * innerH)
          const inX = cx - gap / 2 - barW
          const outX = cx + gap / 2
          const inY = zeroY - inH
          const outY = zeroY - outH
          return (
            <g key={d.date}>
              <rect x={inX} y={inY} width={barW} height={Math.max(0, inH)} rx="4" fill="#0E7A6B" />
              <rect x={outX} y={outY} width={barW} height={Math.max(0, outH)} rx="4" fill="#C2413A" />
              <text
                x={cx}
                y={H - 10}
                textAnchor="middle"
                fontSize="12"
                fill="#6B7A76"
                fontFamily="inherit"
              >
                {d.label}
              </text>
            </g>
          )
        })}

        {(() => {
          const pts = days
            .map((d, i) => `${padL + groupW * i + groupW / 2},${yFor(d.profit)}`)
            .join(' ')
          return (
            <g>
              <polyline
                points={pts}
                fill="none"
                stroke="#14201E"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {days.map((d, i) => {
                const cx = padL + groupW * i + groupW / 2
                const cy = yFor(d.profit)
                return <circle key={d.date} cx={cx} cy={cy} r="4" fill="#14201E" />
              })}
            </g>
          )
        })()}
      </svg>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-hidden="true">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-teal" />Masuk</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-danger" />Keluar</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-ink rounded" />Laba</span>
      </div>

      <table className="sr-only">
        <caption>Ringkasan 7 hari terakhir</caption>
        <thead>
          <tr>
            <th scope="col">Tanggal</th>
            <th scope="col">Masuk</th>
            <th scope="col">Keluar</th>
            <th scope="col">Laba</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.date}>
              <td>{formatDateShort(d.date)}</td>
              <td>{formatRupiah(d.total_in)}</td>
              <td>{formatRupiah(d.total_out)}</td>
              <td>{formatRupiah(d.profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function WeekChart() {
  const range = useMemo(() => lastNDays(7), [])
  const { data, isLoading, isError, error, refetch } = useDailyReport(range)
  const days = useMemo(() => buildDays(data), [data])
  const hasAny = days.some((d) => d.total_in !== 0 || d.total_out !== 0 || d.profit !== 0)

  return (
    <Card className="space-y-4">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-ink">7 Hari Terakhir</h3>
        <p className="text-xs text-muted mt-0.5">Masuk, keluar, dan laba harian</p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-[180px] w-full" />
          <div className="flex gap-4">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
      ) : isError ? (
        <ErrorState
          title="Gagal memuat grafik"
          message={error instanceof Error ? error.message : 'Tidak dapat memuat laporan 7 hari.'}
          onRetry={() => { void refetch() }}
          className="py-8"
        />
      ) : !hasAny ? (
        <EmptyState
          icon={<BarChart3 className="h-6 w-6" />}
          title="Belum ada data"
          description="Grafik akan muncul setelah ada transaksi dalam 7 hari terakhir."
          className="py-8"
        />
      ) : (
        <ChartSvg days={days} />
      )}
    </Card>
  )
}
