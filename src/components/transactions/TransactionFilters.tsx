import { useEffect, useState, type ReactNode } from 'react'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { cn } from '@/lib/utils'
import type { Category, TransactionType } from '@/types'

export type MonthFilter = 'current' | 'last' | 'all'

export interface TransactionFilterState {
  month: MonthFilter
  type: TransactionType | 'all'
  categoryId: string
  createdBy: string
  search: string
}

export const DEFAULT_TRANSACTION_FILTERS: TransactionFilterState = {
  month: 'current',
  type: 'all',
  categoryId: '',
  createdBy: '',
  search: '',
}

export interface FilterUserOption {
  id: string
  username: string
  display_name: string
}

export interface TransactionFiltersProps {
  value: TransactionFilterState
  onChange: (patch: Partial<TransactionFilterState>) => void
  onReset: () => void
  categories: Category[]
  users: FilterUserOption[]
  resultCount?: number
  className?: string
}

const MONTH_LABEL: Record<MonthFilter, string> = {
  current: 'Bulan ini',
  last: 'Bulan lalu',
  all: 'Semua waktu',
}

const selectClass =
  'min-h-12 w-full rounded-control border border-line bg-surface px-3.5 text-base text-ink focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
    </label>
  )
}

export function TransactionFilters({
  value,
  onChange,
  onReset,
  categories,
  users,
  resultCount,
  className,
}: TransactionFiltersProps) {
  const [text, setText] = useState(value.search)
  const [sheetOpen, setSheetOpen] = useState(false)

  useEffect(() => {
    setText(value.search)
  }, [value.search])

  useEffect(() => {
    if (text === value.search) return
    const timer = window.setTimeout(() => onChange({ search: text }), 200)
    return () => window.clearTimeout(timer)
  }, [text, value.search, onChange])

  const visibleCategories = categories.filter(
    (category) => value.type === 'all' || category.type === value.type,
  )
  const selectedCategory = categories.find((category) => category.id === value.categoryId)
  const selectedUser = users.find((user) => user.id === value.createdBy)

  const activeFilterCount =
    (value.month !== 'current' ? 1 : 0) +
    (value.type !== 'all' ? 1 : 0) +
    (value.categoryId ? 1 : 0) +
    (value.createdBy ? 1 : 0) +
    (value.search.trim() ? 1 : 0)

  const canReset =
    value.month !== 'current' ||
    value.type !== 'all' ||
    Boolean(value.categoryId) ||
    Boolean(value.createdBy) ||
    Boolean(value.search.trim())

  function handleTypeChange(nextType: TransactionType | 'all') {
    const keepCategory =
      selectedCategory && (nextType === 'all' || selectedCategory.type === nextType)
    onChange({ type: nextType, categoryId: keepCategory ? value.categoryId : '' })
  }

  function renderFields() {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Bulan">
          <select
            className={selectClass}
            value={value.month}
            onChange={(event) => onChange({ month: event.target.value as MonthFilter })}
          >
            <option value="current">Bulan ini</option>
            <option value="last">Bulan lalu</option>
            <option value="all">Semua waktu</option>
          </select>
        </Field>

        <Field label="Jenis">
          <select
            className={selectClass}
            value={value.type}
            onChange={(event) => handleTypeChange(event.target.value as TransactionType | 'all')}
          >
            <option value="all">Semua jenis</option>
            <option value="in">Masuk</option>
            <option value="out">Keluar</option>
          </select>
        </Field>

        <Field label="Kategori">
          <select
            className={selectClass}
            value={value.categoryId}
            onChange={(event) => onChange({ categoryId: event.target.value })}
          >
            <option value="">Semua kategori</option>
            {visibleCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Petugas">
          <select
            className={selectClass}
            value={value.createdBy}
            onChange={(event) => onChange({ createdBy: event.target.value })}
          >
            <option value="">Semua petugas</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.display_name || user.username}
              </option>
            ))}
          </select>
        </Field>
      </div>
    )
  }

  const chips: Array<{ key: string; label: string; onRemove: () => void }> = []
  if (value.month !== 'current') {
    chips.push({
      key: 'month',
      label: MONTH_LABEL[value.month],
      onRemove: () => onChange({ month: 'current' }),
    })
  }
  if (value.type !== 'all') {
    chips.push({
      key: 'type',
      label: value.type === 'in' ? 'Masuk' : 'Keluar',
      onRemove: () => onChange({ type: 'all' }),
    })
  }
  if (selectedCategory) {
    chips.push({
      key: 'category',
      label: selectedCategory.name,
      onRemove: () => onChange({ categoryId: '' }),
    })
  }
  if (selectedUser) {
    chips.push({
      key: 'user',
      label: selectedUser.display_name || selectedUser.username,
      onRemove: () => onChange({ createdBy: '' }),
    })
  }
  if (value.search.trim()) {
    chips.push({
      key: 'search',
      label: `"${value.search.trim()}"`,
      onRemove: () => {
        setText('')
        onChange({ search: '' })
      },
    })
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Input
            type="text"
            inputMode="search"
            label="Cari transaksi"
            placeholder="Catatan atau alasan batal"
            value={text}
            onChange={(event) => setText(event.target.value)}
            rightSlot={
              text ? (
                <button
                  type="button"
                  onClick={() => {
                    setText('')
                    onChange({ search: '' })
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
        </div>
        <Button
          variant="secondary"
          className="mb-0.5 h-12 shrink-0 sm:hidden"
          leftIcon={<SlidersHorizontal className="h-4 w-4" />}
          onClick={() => setSheetOpen(true)}
        >
          Filter
          {activeFilterCount > 0 && (
            <span className="ml-1 rounded-full bg-teal px-1.5 text-[11px] font-semibold text-white tabular-nums">
              {activeFilterCount}
            </span>
          )}
        </Button>
      </div>

      <div className="hidden sm:block">{renderFields()}</div>

      <div
        className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Filter aktif"
      >
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            onClick={chip.onRemove}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-canvas"
            aria-label={`Hapus filter ${chip.label}`}
          >
            <span className="max-w-[12rem] truncate">{chip.label}</span>
            <X className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
          </button>
        ))}
        {canReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-medium text-teal hover:bg-teal-soft"
          >
            Reset filter
          </button>
        )}
        {typeof resultCount === 'number' && (
          <span className="ml-auto shrink-0 pl-2 text-xs tabular-nums text-muted">
            {resultCount} dimuat
          </span>
        )}
      </div>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Filter Transaksi"
        description="Filter berlaku langsung pada daftar."
        footer={
          <div className="flex flex-col gap-2">
            <Button fullWidth onClick={() => setSheetOpen(false)}>
              Terapkan
            </Button>
            <Button
              variant="ghost"
              fullWidth
              onClick={() => {
                onReset()
                setText('')
                setSheetOpen(false)
              }}
              disabled={!canReset}
            >
              Reset filter
            </Button>
          </div>
        }
      >
        {renderFields()}
      </Sheet>
    </div>
  )
}
