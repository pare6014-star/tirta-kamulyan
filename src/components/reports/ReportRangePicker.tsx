import { Input } from '@/components/ui/Input'
import { currentMonthRange, lastNDays, monthRange, todayISO } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { DateRange } from '@/services/reportService'

export type ReportRangePreset = 'bulan-ini' | 'bulan-lalu' | '30-hari' | 'semua' | 'custom'

export const REPORT_RANGE_PRESETS: Array<{ value: ReportRangePreset; label: string }> = [
  { value: 'bulan-ini', label: 'Bulan ini' },
  { value: 'bulan-lalu', label: 'Bulan lalu' },
  { value: '30-hari', label: '30 hari' },
  { value: 'semua', label: 'Semua' },
  { value: 'custom', label: 'Kustom' },
]

const ALL_TIME_FROM = '1970-01-01'

/** Turunan range dari preset periode laporan. */
export function resolveReportRange(preset: ReportRangePreset, now: Date = new Date()): DateRange {
  if (preset === 'bulan-ini') {
    return currentMonthRange(now)
  }
  if (preset === 'bulan-lalu') {
    const nowDate = now
    const previousMonthStart = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth() - 1, 1))
    const previousMonthISO = `${previousMonthStart.getUTCFullYear()}-${String(previousMonthStart.getUTCMonth() + 1).padStart(2, '0')}-01`
    return monthRange(previousMonthISO)
  }
  if (preset === '30-hari') {
    return lastNDays(30, todayISO(now))
  }
  if (preset === 'semua') {
    return { from: ALL_TIME_FROM, to: todayISO(now) }
  }
  return { from: '', to: '' }
}

export interface ReportRangePickerProps {
  preset: ReportRangePreset
  from: string
  to: string
  onPresetChange: (preset: ReportRangePreset) => void
  onCustomFromChange: (from: string) => void
  onCustomToChange: (to: string) => void
  className?: string
}

export function ReportRangePicker({
  preset,
  from,
  to,
  onPresetChange,
  onCustomFromChange,
  onCustomToChange,
  className,
}: ReportRangePickerProps) {
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div
        className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter periode laporan"
      >
        {REPORT_RANGE_PRESETS.map((option) => {
          const active = option.value === preset
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onPresetChange(option.value)}
              aria-pressed={active}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-150',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                active ? 'border-teal bg-teal text-white' : 'border-line bg-surface text-muted hover:text-ink hover:bg-canvas',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
      {preset === 'custom' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Input label="Dari" type="date" value={from} onChange={(event) => onCustomFromChange(event.target.value)} />
          <Input label="Sampai" type="date" value={to} onChange={(event) => onCustomToChange(event.target.value)} />
        </div>
      ) : null}
    </div>
  )
}
