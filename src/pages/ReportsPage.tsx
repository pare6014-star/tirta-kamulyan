import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { useCategoryReport, useDailyReport, useMonthlyReport, usePeriodSummary, useTicketReport, useTicketReportRows, type DateRange } from '@/queries/useReports'
import { fetchTransactions } from '@/services/transactionService'
import { useToast } from '@/context/ToastProvider'
import { TRANSACTION_CSV_HEADERS, csvFilename, downloadCsv, toCsv, type CsvValue } from '@/lib/csv'
import { currentMonthRange, formatDateShort, shortDayName, todayISO } from '@/lib/date'
import { ReportRangePicker, resolveReportRange, type ReportRangePreset } from '@/components/reports/ReportRangePicker'
import { ReportSummary } from '@/components/reports/ReportSummary'
import { DailyReport } from '@/components/reports/DailyReport'
import { MonthlyReport } from '@/components/reports/MonthlyReport'
import { CategoryBreakdown } from '@/components/reports/CategoryBreakdown'
import { TicketReport } from '@/components/reports/TicketReport'
import { ProfitChart, type ProfitChartDatum } from '@/components/reports/ProfitChart'
import { cn } from '@/lib/utils'

type ReportTab = 'daily' | 'monthly' | 'category' | 'ticket'

const DAILY_REPORT_CSV_HEADERS = ['Tanggal', 'Pendapatan Tiket', 'Warung', 'Masuk Lain', 'Total Masuk', 'Total Keluar', 'Laba Kas', 'Tiket Selesai']
const TICKET_REPORT_CSV_HEADERS = ['Kode', 'Tempat', 'Pelanggan', 'Masuk', 'Keluar', 'Durasi (menit)', 'Tarif per Jam', 'Total', 'Status', 'Petugas']

const TAB_OPTIONS: Array<{ value: ReportTab; label: string }> = [
  { value: 'daily', label: 'Harian' },
  { value: 'monthly', label: 'Bulanan' },
  { value: 'category', label: 'Kategori' },
  { value: 'ticket', label: 'Tiket' },
]

const EXPORT_TRANSACTION_PAGE_SIZE = 100

export function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>('daily')
  const [preset, setPreset] = useState<ReportRangePreset>('bulan-ini')
  const [customFrom, setCustomFrom] = useState(() => currentMonthRange().from)
  const [customTo, setCustomTo] = useState(() => currentMonthRange().to)
  const [year, setYear] = useState<number>(() => new Date().getFullYear())
  const [exporting, setExporting] = useState(false)

  const range: DateRange = preset === 'custom' ? { from: customFrom, to: customTo } : resolveReportRange(preset)
  const toast = useToast()

  const summaryQuery = usePeriodSummary(range)
  const dailyQuery = useDailyReport(range)
  const monthlyQuery = useMonthlyReport(year)
  const categoryQuery = useCategoryReport(range)
  const ticketQuery = useTicketReport(range)
  const ticketRowsQuery = useTicketReportRows(range)

  const chartData = useMemo<ProfitChartDatum[]>(() => {
    if (tab === 'monthly') {
      return (monthlyQuery.data ?? []).map((row) => ({
        label: `Bulan ${row.month}`,
        profit: row.profit,
        income: row.total_in,
        expense: row.total_out,
      }))
    }
    return (dailyQuery.data ?? []).map((row) => ({
      label: shortDayName(row.date),
      profit: row.profit,
      income: row.total_in,
      expense: row.total_out,
    }))
  }, [tab, dailyQuery.data, monthlyQuery.data])

  async function handleExportCsv(): Promise<void> {
    if (exporting) {
      return
    }
    setExporting(true)
    try {
      const dateISO = todayISO()

      if (tab === 'daily') {
        const rows = (dailyQuery.data ?? []).map(
          (row) =>
            [
              row.date,
              row.ticket_revenue,
              row.warung_revenue,
              row.other_revenue,
              row.total_in,
              row.total_out,
              row.profit,
              row.ticket_count,
            ] as CsvValue[],
        )
        downloadCsv(csvFilename('laporan', dateISO), toCsv(DAILY_REPORT_CSV_HEADERS, rows))
        toast.success('Ekspor laporan harian berhasil.')
        return
      }

      if (tab === 'ticket') {
        const rows = (ticketRowsQuery.data ?? []).map(
          (row) =>
            [
              row.code,
              String(row.spot_number),
              row.customer_name,
              row.entered_at,
              row.exited_at,
              row.duration_minutes,
              row.rate_per_hour,
              row.total_amount,
              row.status,
              row.created_by_name,
            ] as CsvValue[],
        )
        downloadCsv(csvFilename('tiket', dateISO), toCsv(TICKET_REPORT_CSV_HEADERS, rows))
        toast.success('Ekspor riwayat tiket berhasil.')
        return
      }

      await exportAllTransactions(range)
      toast.success('Ekspor transaksi berhasil.')
    } catch {
      toast.error('Gagal mengekspor CSV. Coba lagi.')
    } finally {
      setExporting(false)
    }
  }

  async function exportAllTransactions(targetRange?: DateRange): Promise<void> {
    const rows: CsvValue[][] = []
    let offset = 0
    let hasMore = true

    while (hasMore) {
      const page = await fetchTransactions({
        from: targetRange?.from,
        to: targetRange?.to,
        includeVoided: false,
        limit: EXPORT_TRANSACTION_PAGE_SIZE,
        offset,
      })

      for (const transaction of page) {
        rows.push([
          transaction.date,
          transaction.type,
          transaction.category?.name ?? '',
          transaction.amount,
          transaction.note,
          transaction.ticket?.code ?? '',
          transaction.spot?.number ?? '',
          transaction.ticket?.duration_minutes ?? '',
          transaction.ticket?.rate_per_hour ?? '',
          transaction.ticket?.total_amount ?? '',
          transaction.created_by_profile?.display_name ?? transaction.created_by_profile?.username ?? '',
          transaction.updated_by_profile?.display_name ?? transaction.updated_by_profile?.username ?? '',
          transaction.voided_by_profile?.display_name ?? transaction.voided_by_profile?.username ?? '',
          transaction.void_reason ?? '',
        ])
      }

      hasMore = page.length >= EXPORT_TRANSACTION_PAGE_SIZE
      offset += page.length
    }

    downloadCsv(csvFilename('transaksi', todayISO()), toCsv(TRANSACTION_CSV_HEADERS, rows))
  }

  const exportDisabled = useMemo(() => {
    if (tab === 'daily') {
      return dailyQuery.isLoading || (dailyQuery.data?.length ?? 0) === 0
    }
    if (tab === 'monthly') {
      return monthlyQuery.isLoading || (monthlyQuery.data?.length ?? 0) === 0
    }
    if (tab === 'category') {
      return categoryQuery.isLoading || (categoryQuery.data?.length ?? 0) === 0
    }
    return ticketRowsQuery.isLoading || (ticketRowsQuery.data?.length ?? 0) === 0
  }, [tab, dailyQuery, monthlyQuery, categoryQuery, ticketRowsQuery])

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Laporan"
        description={`Periode ${formatDateShort(range.from)} – ${formatDateShort(range.to)}`}
        action={
          <Button
            variant="secondary"
            size="md"
            onClick={() => {
              void handleExportCsv()
            }}
            loading={exporting}
            disabled={exportDisabled}
            leftIcon={<Download className="h-4 w-4" aria-hidden="true" />}
          >
            Ekspor CSV
          </Button>
        }
      />

      <ReportRangePicker
        preset={preset}
        from={customFrom}
        to={customTo}
        onPresetChange={setPreset}
        onCustomFromChange={setCustomFrom}
        onCustomToChange={setCustomTo}
      />

      <ReportSummary
        summary={summaryQuery.data ?? null}
        loading={summaryQuery.isLoading}
        error={summaryQuery.error}
        onRetry={() => {
          void summaryQuery.refetch()
        }}
      />

      <div
        className="flex items-center gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Jenis laporan"
      >
        {TAB_OPTIONS.map((option) => {
          const active = option.value === tab
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => setTab(option.value)}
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

      {tab === 'daily' && (
        <DailyReport
          rows={dailyQuery.data ?? []}
          loading={dailyQuery.isLoading}
          error={dailyQuery.error}
          onRetry={() => {
            void dailyQuery.refetch()
          }}
        />
      )}

      {tab === 'monthly' && (
        <MonthlyReport
          year={year}
          rows={monthlyQuery.data ?? []}
          onYearChange={setYear}
          loading={monthlyQuery.isLoading}
          error={monthlyQuery.error}
          onRetry={() => {
            void monthlyQuery.refetch()
          }}
        />
      )}

      {tab === 'category' && (
        <CategoryBreakdown
          rows={categoryQuery.data ?? []}
          loading={categoryQuery.isLoading}
          error={categoryQuery.error}
          onRetry={() => {
            void categoryQuery.refetch()
          }}
        />
      )}

      {tab === 'ticket' && (
        <TicketReport
          rows={ticketQuery.data ?? []}
          loading={ticketQuery.isLoading}
          error={ticketQuery.error}
          onRetry={() => {
            void ticketQuery.refetch()
          }}
        />
      )}

      {(tab === 'daily' || tab === 'monthly') && <ProfitChart data={chartData} />}
    </div>
  )
}
