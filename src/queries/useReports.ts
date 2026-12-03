import { useQuery } from '@tanstack/react-query'
import { keys } from '@/queries/keys'
import {
  fetchBalance,
  fetchCategoryReport,
  fetchDailyReport,
  fetchMonthlyReport,
  fetchPeriodSummary,
  fetchTicketReport,
  fetchTicketReportRows,
  type DateRange,
  type TicketReportDetailRow,
} from '@/services/reportService'

export type { DateRange, TicketReportDetailRow }

function hasRange(range: DateRange | null | undefined): range is DateRange {
  return Boolean(range?.from && range?.to)
}

export function useBalance() {
  return useQuery({
    queryKey: keys.balance(),
    queryFn: fetchBalance,
  })
}

export function usePeriodSummary(range: DateRange | null | undefined) {
  return useQuery({
    queryKey: keys.reportSummary(range ?? null),
    queryFn: () => fetchPeriodSummary(range as DateRange),
    enabled: hasRange(range),
  })
}

export function useDailyReport(range: DateRange | null | undefined) {
  return useQuery({
    queryKey: keys.reportDaily(range ?? null),
    queryFn: () => fetchDailyReport(range as DateRange),
    enabled: hasRange(range),
  })
}

export function useMonthlyReport(year: number | null | undefined) {
  return useQuery({
    queryKey: keys.reportMonthly(year ?? 0),
    queryFn: () => fetchMonthlyReport(year as number),
    enabled: typeof year === 'number' && Number.isFinite(year),
  })
}

export function useCategoryReport(range: DateRange | null | undefined) {
  return useQuery({
    queryKey: keys.reportCategory(range ?? null),
    queryFn: () => fetchCategoryReport(range as DateRange),
    enabled: hasRange(range),
  })
}

export function useTicketReport(range: DateRange | null | undefined) {
  return useQuery({
    queryKey: keys.reportTicket(range ?? null),
    queryFn: () => fetchTicketReport(range as DateRange),
    enabled: hasRange(range),
  })
}

/** Satu baris per tiket (untuk tabel riwayat & ekspor CSV di tab Tiket). */
export function useTicketReportRows(range: DateRange | null | undefined) {
  return useQuery({
    queryKey: keys.reportTicketRows(range ?? null),
    queryFn: () => fetchTicketReportRows(range as DateRange),
    enabled: hasRange(range),
  })
}
