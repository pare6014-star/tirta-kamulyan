import { useCallback, useEffect, useState } from 'react'
import { Receipt } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { useCompleteTicket, useQuoteTicket } from '@/queries/usePlaces'
import { formatRupiah } from '@/lib/currency'
import { formatDuration } from '@/lib/date'
import { messageFromError, quoteChangedTotal } from '@/lib/errors'
import type { CompleteTicketResult, Ticket, TicketQuote } from '@/types'

export interface CheckoutSheetProps {
  open: boolean
  onClose: () => void
  ticket: Ticket | null
  spotNumber: number
  online: boolean
  onCompleted: (result: CompleteTicketResult) => void
  onRefresh: () => void
}

export function CheckoutSheet({
  open,
  onClose,
  ticket,
  spotNumber,
  online,
  onCompleted,
  onRefresh,
}: CheckoutSheetProps) {
  const quoteMutation = useQuoteTicket()
  const completeMutation = useCompleteTicket()
  const ticketId = ticket?.id ?? null

  const [quote, setQuote] = useState<TicketQuote | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const runQuote = useCallback(async () => {
    if (!ticketId) return
    setLoading(true)
    setError(null)
    setNotice(null)
    setQuote(null)
    try {
      setQuote(await quoteMutation.mutateAsync(ticketId))
    } catch (quoteError) {
      setError(messageFromError(quoteError))
      onRefresh()
    } finally {
      setLoading(false)
    }
    // onRefresh sengaja tidak masuk dependensi agar quote tidak berulang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticketId])

  useEffect(() => {
    if (!open) return
    void runQuote()
  }, [open, ticketId, runQuote])

  async function handleConfirm() {
    if (!ticketId || !quote) return
    setSubmitting(true)
    setError(null)
    try {
      const result = await completeMutation.mutateAsync({
        ticketId,
        expectedTotal: quote.total,
      })
      onCompleted(result)
    } catch (completeError) {
      const changedTotal = quoteChangedTotal(completeError)
      const rawMessage =
        completeError instanceof Error ? completeError.message : String(completeError ?? '')
      if (changedTotal !== null) {
        setQuote((previous) => (previous ? { ...previous, total: changedTotal } : previous))
        setNotice(messageFromError(completeError))
      } else if (rawMessage.includes('QUOTE_CHANGED')) {
        await runQuote()
        setNotice('Total berubah karena durasi bertambah. Periksa nominal baru lalu konfirmasi ulang.')
      } else {
        setError(messageFromError(completeError))
        onRefresh()
      }
    } finally {
      setSubmitting(false)
    }
  }

  const busy = loading || submitting

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Checkout Tempat ${spotNumber}`}
      description="Periksa total sebelum mencatat pembayaran."
      footer={
        <div className="flex flex-col gap-2">
          <Button
            size="lg"
            fullWidth
            loading={submitting}
            disabled={!online || loading || !quote}
            onClick={() => void handleConfirm()}
          >
            Konfirmasi Pembayaran
          </Button>
          <Button variant="ghost" fullWidth onClick={onClose} disabled={submitting}>
            Batal
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {loading && (
          <div className="space-y-3" aria-busy="true" aria-live="polite">
            <div className="h-4 w-32 animate-pulse rounded bg-line/70" />
            <div className="h-20 animate-pulse rounded-control bg-line/50" />
            <p className="text-sm text-muted">Menghitung total dari server…</p>
          </div>
        )}

        {error && !quote && (
          <div className="rounded-control bg-danger/10 px-3 py-2.5 text-sm text-danger" role="alert">
            <p>{error}</p>
            <Button
              variant="secondary"
              size="md"
              className="mt-3"
              onClick={() => void runQuote()}
              disabled={!online || loading}
            >
              Coba lagi
            </Button>
          </div>
        )}

        {quote && !loading && (
          <>
            <div className="flex items-center gap-3 rounded-control border border-line bg-canvas px-4 py-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-teal-soft text-teal">
                <Receipt className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted">Total pembayaran</p>
                <p className="text-2xl font-bold tabular-nums text-ink">{formatRupiah(quote.total)}</p>
              </div>
            </div>

            <div className="divide-y divide-line rounded-control border border-line px-3.5">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm text-muted">Durasi final</span>
                <span className="text-sm font-medium text-ink">
                  {formatDuration(quote.duration_minutes)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm text-muted">Ditagihkan</span>
                <span className="text-sm font-medium text-ink tabular-nums">
                  {quote.billable_hours} jam
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 py-2.5">
                <span className="text-sm text-muted">Total</span>
                <span className="text-sm font-semibold text-teal tabular-nums">
                  {formatRupiah(quote.total)}
                </span>
              </div>
            </div>
          </>
        )}

        {notice && (
          <div className="rounded-control border border-gold/40 bg-gold/10 px-3 py-2.5 text-sm text-ink" role="status">
            {notice}
          </div>
        )}

        {error && quote && (
          <div className="rounded-control bg-danger/10 px-3 py-2.5 text-sm text-danger" role="alert">
            {error}
          </div>
        )}

        {!online && (
          <p className="text-sm text-danger" role="status">
            Koneksi terputus. Mutasi dinonaktifkan sampai online.
          </p>
        )}

        {busy && <p className="sr-only" role="status">Memproses…</p>}
      </div>
    </Sheet>
  )
}
