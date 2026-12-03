import type { ReactNode } from 'react'
import { ArrowDownLeft, ArrowUpRight, ReceiptText, Wallet } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { formatRupiah } from '@/lib/currency'
import type { PeriodSummary } from '@/types'

export interface ReportSummaryProps {
  summary: PeriodSummary | null
  loading: boolean
  error?: Error | null
  onRetry?: () => void
  className?: string
}

type SummaryTone = 'teal' | 'danger' | 'gold'

interface SummaryStatProps {
  label: string
  value: string
  icon: ReactNode
  tone: SummaryTone
}

function SummaryStat({ label, value, icon, tone }: SummaryStatProps) {
  const iconToneClass =
    tone === 'teal'
      ? 'bg-teal-soft text-teal'
      : tone === 'danger'
        ? 'bg-danger/10 text-danger'
        : 'bg-gold/15 text-gold'

  return (
    <div className="rounded-control border border-line bg-canvas px-3 py-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${iconToneClass}`}
          aria-hidden="true"
        >
          {icon}
        </span>
        {label}
      </p>
      <p className="mt-2 text-xl font-bold leading-tight tabular-nums text-ink">{value}</p>
    </div>
  )
}

export function ReportSummary({ summary, loading, error, onRetry, className }: ReportSummaryProps) {
  if (loading) {
    return (
      <Card className={className}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-2 rounded-control border border-line bg-canvas px-3 py-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-24" />
            </div>
          ))}
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card padded={false} className={className}>
        <ErrorState
          title="Gagal memuat ringkasan"
          message={error instanceof Error ? error.message : 'Tidak dapat memuat ringkasan laba.'}
          onRetry={onRetry}
          className="py-8"
        />
      </Card>
    )
  }

  if (!summary) {
    return null
  }

  const profitTone: SummaryTone = summary.profit >= 0 ? 'teal' : 'danger'

  return (
    <Card className={className}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryStat label="Masuk" value={formatRupiah(summary.total_in)} icon={<ArrowDownLeft className="h-3.5 w-3.5" aria-hidden="true" />} tone="teal" />
        <SummaryStat label="Keluar" value={formatRupiah(summary.total_out)} icon={<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />} tone="danger" />
        <SummaryStat label="Laba Kas" value={formatRupiah(summary.profit)} icon={<Wallet className="h-3.5 w-3.5" aria-hidden="true" />} tone={profitTone} />
        <SummaryStat label="Tiket Selesai" value={String(summary.ticket_count)} icon={<ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />} tone="gold" />
      </div>
      <p className="mt-3 text-xs text-muted">Laba Kas = masuk - keluar</p>
    </Card>
  )
}
