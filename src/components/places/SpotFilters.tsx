import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/utils'

export type SpotFilter = 'all' | 'empty' | 'occupied' | 'inactive'

export interface SpotFiltersProps {
  filter: SpotFilter
  onFilterChange: (filter: SpotFilter) => void
  search: string
  onSearchChange: (value: string) => void
  counts: Record<SpotFilter, number>
  onReset: () => void
  className?: string
}

const FILTER_OPTIONS: Array<{ value: SpotFilter; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'empty', label: 'Kosong' },
  { value: 'occupied', label: 'Terisi' },
  { value: 'inactive', label: 'Nonaktif' },
]

export function SpotFilters({
  filter,
  onFilterChange,
  search,
  onSearchChange,
  counts,
  onReset,
  className,
}: SpotFiltersProps) {
  const [text, setText] = useState(search)

  // Sinkron saat parent mereset pencarian (mis. tombol reset filter).
  useEffect(() => {
    setText(search)
  }, [search])

  // Debounce 200 ms supaya grid 100 tempat tidak difilter tiap ketukan.
  useEffect(() => {
    if (text === search) return
    const timer = window.setTimeout(() => onSearchChange(text), 200)
    return () => window.clearTimeout(timer)
  }, [text, search, onSearchChange])

  const canReset = filter !== 'all' || search.trim().length > 0

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <Input
        type="text"
        inputMode="search"
        label="Cari tempat"
        placeholder="Nomor atau nama pelanggan"
        value={text}
        onChange={(event) => setText(event.target.value)}
        rightSlot={
          text ? (
            <button
              type="button"
              onClick={() => {
                setText('')
                onSearchChange('')
              }}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink"
              aria-label="Hapus pencarian"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <span className="inline-flex h-11 w-11 items-center justify-center text-muted" aria-hidden="true">
              <Search className="h-4 w-4" />
            </span>
          )
        }
      />

      <div
        className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter status tempat"
      >
        {FILTER_OPTIONS.map((option) => {
          const active = option.value === filter
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onFilterChange(option.value)}
              aria-pressed={active}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium',
                'transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                active
                  ? 'border-teal bg-teal text-white'
                  : 'border-line bg-surface text-muted hover:text-ink hover:bg-canvas',
              )}
            >
              {option.label}
              <span className={cn('text-[11px] tabular-nums', active ? 'text-white/80' : 'text-muted')}>
                {counts[option.value]}
              </span>
            </button>
          )
        })}

        {canReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-medium text-teal hover:bg-teal-soft"
          >
            Reset
          </button>
        )}
      </div>
    </div>
  )
}
