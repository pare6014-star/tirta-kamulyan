import { formatRupiah } from '@/lib/currency'
import { cn } from '@/lib/utils'

export interface ProfitChartDatum {
  label: string
  profit: number
  income?: number
  expense?: number
}

export interface ProfitChartProps {
  data: ProfitChartDatum[]
  className?: string
}

const CHART_WIDTH = 320
const CHART_HEIGHT = 180
const CHART_PAD_TOP = 14
const CHART_PAD_BOTTOM = 26
const CHART_COLOR_TEAL = '#0E7A6B'
const CHART_COLOR_DANGER = '#C2413A'
const CHART_GRID_COLOR = '#E6E8E2'

export function ProfitChart({ data, className }: ProfitChartProps) {
  if (data.length === 0) {
    return null
  }

  const values = data.map((datum) => datum.profit)
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values)
  const span = max - min || 1
  const count = data.length
  const plotWidth = CHART_WIDTH - 16
  const plotHeight = CHART_HEIGHT - CHART_PAD_TOP - CHART_PAD_BOTTOM
  const x = (index: number) => 8 + (count <= 1 ? plotWidth / 2 : (index / (count - 1)) * plotWidth)
  const y = (value: number) => CHART_PAD_TOP + (1 - (value - min) / span) * plotHeight
  const baseY = y(0)
  const linePath = data.map((datum, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(2)} ${y(datum.profit).toFixed(2)}`).join(' ')
  const areaPath = `${linePath} L ${x(count - 1).toFixed(2)} ${baseY.toFixed(2)} L ${x(0).toFixed(2)} ${baseY.toFixed(2)} Z`
  const lineColor = values.every((value) => value >= 0) ? CHART_COLOR_TEAL : CHART_COLOR_DANGER
  const lowest = data.reduce((acc, datum) => (datum.profit < acc.profit ? datum : acc))
  const highest = data.reduce((acc, datum) => (datum.profit > acc.profit ? datum : acc))
  const averageProfit = values.reduce((acc, value) => acc + value, 0) / values.length

  return (
    <div className={cn('w-full', className)}>
      <svg viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} className="h-auto w-full" aria-hidden="true">
        <line x1={8} x2={CHART_WIDTH - 8} y1={baseY} y2={baseY} stroke={CHART_GRID_COLOR} strokeWidth={1} />
        <path d={areaPath} fill="rgba(14, 122, 107, 0.12)" />
        <path
          d={linePath}
          fill="none"
          stroke={lineColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {data.map((datum, index) => (
          <circle
            key={index}
            cx={x(index)}
            cy={y(datum.profit)}
            r={3}
            fill={datum.profit >= 0 ? CHART_COLOR_TEAL : CHART_COLOR_DANGER}
          />
        ))}
        {data.map((datum, index) => (
          <text key={index} x={x(index)} y={CHART_HEIGHT - 8} textAnchor="middle" fontSize={8} fill="#6B7A76">
            {datum.label}
          </text>
        ))}
      </svg>
      <p className="sr-only">
        Grafik laba kas: {data.length} data. Laba terendah {formatRupiah(lowest.profit)} pada {lowest.label}. Laba tertinggi{' '}
        {formatRupiah(highest.profit)} pada {highest.label}. Rata-rata laba {formatRupiah(averageProfit)}.
      </p>
    </div>
  )
}
