import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  DEFAULT_TRANSACTION_FILTERS,
  TransactionFilters,
  type TransactionFilterState,
} from '@/components/transactions/TransactionFilters'
import { TransactionList } from '@/components/transactions/TransactionList'
import { TransactionFormSheet } from '@/components/transactions/TransactionFormSheet'
import { TransactionDetailSheet } from '@/components/transactions/TransactionDetailSheet'
import { useCategories } from '@/queries/useCategories'
import { useTransactions } from '@/queries/useTransactions'
import { useUsers } from '@/queries/useUsers'
import { useBalance, usePeriodSummary } from '@/queries/useReports'
import { useAuth } from '@/context/AuthProvider'
import { useOnlineStatus } from '@/hooks/useOnlineStatus'
import { toast } from '@/context/ToastProvider'
import { csvFilename, downloadCsv, toCsv, TRANSACTION_CSV_HEADERS } from '@/lib/csv'
import { formatRupiah } from '@/lib/currency'
import { currentMonthRange, monthRange, todayISO } from '@/lib/date'
import { messageFromError } from '@/lib/errors'
import { isAdmin } from '@/lib/permissions'
import { fetchTransactions } from '@/services/transactionService'
import type { TransactionWithRelations } from '@/services/transactionService'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 50
const CSV_PAGE_SIZE = 100

function previousMonthStart(now: Date): string {
  const current = currentMonthRange(now)
  const [year, month] = current.from.split('-').map(Number)
  const previous = new Date(Date.UTC(year, month - 2, 1))
  const m = String(previous.getUTCMonth() + 1).padStart(2, '0')
  return `${previous.getUTCFullYear()}-${m}-01`
}

function resolveRange(month: TransactionFilterState['month']): { from: string; to: string } | null {
  if (month === 'all') return null
  if (month === 'last') return monthRange(previousMonthStart(new Date()))
  return currentMonthRange()
}

function periodLabel(month: TransactionFilterState['month']): string {
  if (month === 'current') return 'Bulan ini'
  if (month === 'last') return 'Bulan lalu'
  return 'Semua waktu'
}

export function TransactionsPage() {
  const { role } = useAuth()
  const admin = isAdmin(role)
  const online = useOnlineStatus()
  const [searchParams, setSearchParams] = useSearchParams()

  const [filters, setFilters] = useState<TransactionFilterState>(DEFAULT_TRANSACTION_FILTERS)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [exporting, setExporting] = useState(false)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<TransactionWithRelations | null>(null)
  const [detail, setDetail] = useState<TransactionWithRelations | null>(null)

  const categoriesQuery = useCategories()
  const usersQuery = useUsers()

  const range = useMemo(() => resolveRange(filters.month), [filters.month])

  const queryFilters = useMemo(
    () => ({
      from: range?.from,
      to: range?.to,
      type: filters.type,
      categoryId: filters.categoryId || undefined,
      createdBy: filters.createdBy || undefined,
      search: filters.search.trim() || undefined,
      limit: pageSize,
    }),
    [range, filters, pageSize],
  )

  const transactionsQuery = useTransactions(queryFilters)
  const periodSummary = usePeriodSummary(range)
  const balance = useBalance()

  const activeCategories = useMemo(
    () =>
      (categoriesQuery.data ?? []).filter(
        (category) => !category.is_system && !category.archived_at,
      ),
    [categoriesQuery.data],
  )

  const filterUsers = useMemo(
    () =>
      (usersQuery.data ?? [])
        .filter((user) => user.active)
        .map((user) => ({
          id: user.user_id,
          username: user.username,
          display_name: user.display_name,
        })),
    [usersQuery.data],
  )

  const transactions = transactionsQuery.data ?? []
  const hasMore = transactions.length >= pageSize
  const loadingMore = transactionsQuery.isFetching && !transactionsQuery.isLoading

  const detailTransaction = detail
    ? transactions.find((transaction) => transaction.id === detail.id) ?? detail
    : null

  const summary = useMemo(() => {
    if (range) {
      if (!periodSummary.data) return null
      return {
        totalIn: periodSummary.data.total_in,
        totalOut: periodSummary.data.total_out,
        profit: periodSummary.data.profit,
      }
    }
    if (!balance.data) return null
    return {
      totalIn: balance.data.total_in,
      totalOut: balance.data.total_out,
      profit: balance.data.total_in - balance.data.total_out,
    }
  }, [range, periodSummary.data, balance.data])

  const updateFilters = useCallback((patch: Partial<TransactionFilterState>) => {
    setFilters((previous) => ({ ...previous, ...patch }))
    setPageSize(PAGE_SIZE)
  }, [])

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_TRANSACTION_FILTERS)
    setPageSize(PAGE_SIZE)
  }, [])

  const openCreate = useCallback(() => {
    setEditing(null)
    setFormOpen(true)
  }, [])

  const openEdit = useCallback((transaction: TransactionWithRelations) => {
    setEditing(transaction)
    setDetail(null)
    setFormOpen(true)
  }, [])

  const handleSaved = useCallback(() => {
    setFormOpen(false)
    setEditing(null)
  }, [])

  const handleVoided = useCallback(() => {
    setDetail(null)
  }, [])

  const loadMore = useCallback(() => {
    setPageSize((size) => size + PAGE_SIZE)
  }, [])

  // Deep link dari Beranda: /transaksi?action=new
  useEffect(() => {
    if (searchParams.get('action') !== 'new') return
    setEditing(null)
    setFormOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('action')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const exportCsv = useCallback(async () => {
    if (!online) {
      toast.error('Koneksi terputus. Coba lagi setelah online.')
      return
    }
    setExporting(true)
    try {
      const base = {
        from: range?.from,
        to: range?.to,
        type: filters.type,
        categoryId: filters.categoryId || undefined,
        createdBy: filters.createdBy || undefined,
        search: filters.search.trim() || undefined,
      }

      const collected: TransactionWithRelations[] = []
      let offset = 0
      for (let guard = 0; guard < 1000; guard += 1) {
        const page = await fetchTransactions({ ...base, limit: CSV_PAGE_SIZE, offset })
        collected.push(...page)
        if (page.length < CSV_PAGE_SIZE) break
        offset += CSV_PAGE_SIZE
      }

      if (collected.length === 0) {
        toast.error('Tidak ada transaksi untuk diekspor.')
        return
      }

      const rows = collected.map((transaction) => [
        transaction.date,
        transaction.type === 'in' ? 'Masuk' : 'Keluar',
        transaction.category?.name ?? '',
        transaction.amount,
        transaction.note,
        transaction.ticket?.code ?? '',
        transaction.spot?.number ?? '',
        transaction.ticket?.duration_minutes ?? '',
        transaction.ticket?.rate_per_hour ?? '',
        transaction.ticket?.total_amount ?? '',
        transaction.created_by_profile?.username ?? '',
        transaction.updated_by_profile?.username ?? '',
        transaction.voided_by_profile?.username ?? '',
        transaction.void_reason ?? '',
      ])

      downloadCsv(
        csvFilename('transaksi', todayISO()),
        toCsv(TRANSACTION_CSV_HEADERS, rows),
      )
      toast.success(`${collected.length} transaksi diekspor.`)
    } catch (error) {
      toast.error(messageFromError(error))
    } finally {
      setExporting(false)
    }
  }, [online, range, filters])

  return (
    <div className="space-y-4">
      <PageHeader
        title="Transaksi"
        description="Uang masuk dan keluar, tanpa menghapus riwayat."
        action={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="md"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={() => void exportCsv()}
              loading={exporting}
              disabled={!online || exporting}
            >
              CSV
            </Button>
            <Button
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={openCreate}
            >
              Catat
            </Button>
          </div>
        }
      />

      <TransactionFilters
        value={filters}
        onChange={updateFilters}
        onReset={resetFilters}
        categories={activeCategories}
        users={filterUsers}
        resultCount={transactionsQuery.isLoading ? undefined : transactions.length}
      />

      <Card padded={false} className="p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-muted">Ringkasan {periodLabel(filters.month)}</p>
          <p className="text-[11px] text-muted">Void tidak dihitung</p>
        </div>
        {summary ? (
          <div className="mt-2 grid grid-cols-3 gap-2">
            <div>
              <p className="text-[11px] text-muted">Masuk</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-teal">
                {formatRupiah(summary.totalIn)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted">Keluar</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-danger">
                {formatRupiah(summary.totalOut)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-muted">Laba Kas</p>
              <p
                className={cn(
                  'mt-0.5 text-sm font-semibold tabular-nums',
                  summary.profit < 0 ? 'text-danger' : 'text-teal',
                )}
              >
                {formatRupiah(summary.profit)}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((cell) => (
              <Skeleton key={cell} className="h-9 w-full" />
            ))}
          </div>
        )}
      </Card>

      <TransactionList
        transactions={transactions}
        loading={transactionsQuery.isLoading}
        errorMessage={
          transactionsQuery.isError ? messageFromError(transactionsQuery.error) : null
        }
        onRetry={() => void transactionsQuery.refetch()}
        onSelect={setDetail}
        hasMore={hasMore}
        loadingMore={loadingMore}
        onLoadMore={loadMore}
        onAdd={openCreate}
      />

      <TransactionFormSheet
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditing(null)
        }}
        transaction={editing}
        categories={activeCategories}
        online={online}
        onSaved={handleSaved}
      />

      <TransactionDetailSheet
        open={Boolean(detail)}
        onClose={() => setDetail(null)}
        transaction={detailTransaction}
        isAdmin={admin}
        online={online}
        onEdit={openEdit}
        onVoided={handleVoided}
      />
    </div>
  )
}
