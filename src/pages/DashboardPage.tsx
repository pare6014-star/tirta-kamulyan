import { useMemo } from 'react'
import { Wallet } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { StatCard } from '@/components/dashboard/StatCard'
import { OccupancyCard } from '@/components/dashboard/OccupancyCard'
import { QuickActions } from '@/components/dashboard/QuickActions'
import { WeekChart } from '@/components/dashboard/WeekChart'
import { RecentTransactions } from '@/components/dashboard/RecentTransactions'
import { useAuth } from '@/context/AuthProvider'
import { useBalance, usePeriodSummary } from '@/queries/useReports'
import { formatRupiah } from '@/lib/currency'
import { currentMonthRange, formatDateLong, greeting, todayISO } from '@/lib/date'
import { cn } from '@/lib/utils'
import type { PeriodSummary } from '@/types'

function ProfitValue({ value }: { value: number }) {
  const negative = value < 0
  return (
    <span className={cn('tabular-nums', negative ? 'text-danger' : 'text-teal')}>
      {formatRupiah(value)}
    </span>
  )
}

function ProfitDetail({ summary }: { summary: PeriodSummary }) {
  return (
    <div className="flex items-center gap-3 text-xs text-muted">
      <span className="min-w-0 truncate">
        Masuk <span className="tabular-nums text-ink font-medium">{formatRupiah(summary.total_in)}</span>
      </span>
      <span className="text-line" aria-hidden="true">|</span>
      <span className="min-w-0 truncate">
        Keluar <span className="tabular-nums text-ink font-medium">{formatRupiah(summary.total_out)}</span>
      </span>
    </div>
  )
}

function ProfitCard({
  label,
  summary,
  loading,
  error,
  onRetry,
}: {
  label: string
  summary: PeriodSummary | undefined
  loading: boolean
  error: unknown
  onRetry: () => void
}) {
  if (loading) {
    return (
      <Card className="space-y-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-3 w-full max-w-[180px]" />
      </Card>
    )
  }

  if (error) {
    return (
      <Card padded={false}>
        <ErrorState
          title={label}
          message={error instanceof Error ? error.message : 'Tidak dapat memuat data.'}
          onRetry={onRetry}
          className="py-6"
        />
      </Card>
    )
  }

  const profit = summary?.profit ?? 0

  return (
    <Card className="space-y-2 min-w-0">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="text-xl font-bold leading-tight sm:text-2xl">
        <ProfitValue value={profit} />
      </p>
      {summary ? <ProfitDetail summary={summary} /> : null}
    </Card>
  )
}

function BalanceCard() {
  const { data, isLoading, isError, error, refetch } = useBalance()

  if (isError) {
    return (
      <Card className="bg-teal border-teal text-white space-y-3">
        <p className="text-xs font-medium text-white/80">Saldo Kas</p>
        <p className="text-sm text-white/90">{error instanceof Error ? error.message : 'Tidak dapat memuat saldo kas.'}</p>
        <button
          type="button"
          onClick={() => { void refetch() }}
          className="inline-flex min-h-11 items-center justify-center rounded-control border border-white/30 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Coba lagi
        </button>
      </Card>
    )
  }

  return (
    <StatCard
      variant="teal"
      loading={isLoading}
      label="Saldo Kas"
      icon={<Wallet className="h-5 w-5" />}
      value={formatRupiah(data?.balance ?? 0)}
      detail={
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              Masuk <span className="font-semibold tabular-nums text-white">{formatRupiah(data?.total_in ?? 0)}</span>
            </span>
            <span>
              Keluar <span className="font-semibold tabular-nums text-white">{formatRupiah(data?.total_out ?? 0)}</span>
            </span>
          </div>
          <p className="text-white/70">Masuk − keluar sepanjang waktu</p>
        </div>
      }
    />
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const today = todayISO()
  const todayRange = useMemo(() => ({ from: today, to: today }), [today])
  const monthRange = useMemo(() => currentMonthRange(), [])

  const todaySummary = usePeriodSummary(todayRange)
  const monthSummary = usePeriodSummary(monthRange)

  const name = user?.profile.display_name?.trim() || user?.profile.username || ''
  const title = name ? `${greeting()}, ${name}` : greeting()
  const dateLabel = formatDateLong(today)

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader title={title} description={dateLabel} />

      <BalanceCard />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ProfitCard
          label="Laba Hari Ini"
          summary={todaySummary.data}
          loading={todaySummary.isLoading}
          error={todaySummary.isError ? todaySummary.error : null}
          onRetry={() => { void todaySummary.refetch() }}
        />
        <ProfitCard
          label="Laba Bulan Ini"
          summary={monthSummary.data}
          loading={monthSummary.isLoading}
          error={monthSummary.isError ? monthSummary.error : null}
          onRetry={() => { void monthSummary.refetch() }}
        />
      </div>

      <OccupancyCard />

      <QuickActions />

      <WeekChart />

      <RecentTransactions />
    </div>
  )
}

