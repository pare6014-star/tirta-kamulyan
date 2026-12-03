import { useEffect, useState, type ReactNode } from 'react'
import { Clock3, Lock, ReceiptText, Undo2, UserRound } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useCancelTicket } from '@/queries/usePlaces'
import { toast } from '@/context/ToastProvider'
import { calculateBill } from '@/lib/billing'
import { formatRupiah } from '@/lib/currency'
import { formatDateShort, formatDuration, formatTime, toISODate } from '@/lib/date'
import { messageFromError } from '@/lib/errors'
import { cn } from '@/lib/utils'
import type { Ticket } from '@/types'

export interface SpotRef {
  id: string
  number: number
}

export interface TicketDetailSheetProps {
  open: boolean
  onClose: () => void
  ticket: Ticket | null
  spot: SpotRef | null
  now: number
  isAdmin: boolean
  online: boolean
  onCheckout: (ticket: Ticket, spot: SpotRef | null) => void
  onRefresh: () => void
  onSetSpotActive: (spotId: string, active: boolean) => Promise<void>
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <span className="text-sm text-muted">{label}</span>
      <span className="text-right text-sm font-medium text-ink">{children}</span>
    </div>
  )
}

function enteredLabel(iso: string): string {
  const dateISO = toISODate(new Date(iso))
  return `${formatDateShort(dateISO)} · ${formatTime(iso)}`
}

function StatusBadge({ ticket }: { ticket: Ticket }) {
  if (ticket.status === 'active') return <Badge tone="teal">Aktif</Badge>
  if (ticket.status === 'completed') return <Badge tone="neutral">Selesai</Badge>
  return <Badge tone="danger">Dibatalkan</Badge>
}

export function TicketDetailSheet({
  open,
  onClose,
  ticket,
  spot,
  now,
  isAdmin,
  online,
  onCheckout,
  onRefresh,
  onSetSpotActive,
}: TicketDetailSheetProps) {
  const cancelTicket = useCancelTicket()
  const [showCancel, setShowCancel] = useState(false)
  const [reason, setReason] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [confirmActivate, setConfirmActivate] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [activating, setActivating] = useState(false)

  useEffect(() => {
    if (!open) return
    setShowCancel(false)
    setReason('')
    setConfirmCancel(false)
    setConfirmActivate(false)
    setServerError(null)
  }, [open, ticket?.id])

  const spotNumber = spot?.number ?? ticket?.spot?.number ?? 0
  const isActive = ticket?.status === 'active'
  const isCompleted = ticket?.status === 'completed'
  const isCancelled = ticket?.status === 'cancelled'
  const running = ticket && isActive
    ? calculateBill(ticket.rate_per_hour, ticket.entered_at, now)
    : null

  const reasonTooShort = reason.trim().length < 5
  const busy = cancelTicket.isPending || activating

  function handleAskCancel() {
    setServerError(null)
    if (reasonTooShort) {
      setServerError('Alasan minimal 5 karakter.')
      return
    }
    setConfirmCancel(true)
  }

  async function handleCancel() {
    if (!ticket) return
    setServerError(null)
    try {
      await cancelTicket.mutateAsync({ ticketId: ticket.id, reason: reason.trim() })
      toast.success(`Tiket tempat ${spotNumber} dibatalkan.`)
      setConfirmCancel(false)
      onClose()
    } catch (error) {
      setConfirmCancel(false)
      setServerError(messageFromError(error))
      onRefresh()
    }
  }

  async function handleActivate() {
    if (!spot) return
    setServerError(null)
    setActivating(true)
    try {
      await onSetSpotActive(spot.id, true)
      toast.success(`Tempat ${spot.number} diaktifkan kembali.`)
      setConfirmActivate(false)
      onClose()
    } catch (error) {
      setConfirmActivate(false)
      setServerError(messageFromError(error))
      onRefresh()
    } finally {
      setActivating(false)
    }
  }

  const title = ticket ? `Tiket Tempat ${spotNumber}` : `Tempat ${spotNumber || ''}`.trim()

  const footer = showCancel ? undefined : ticket ? (
    <div className="flex flex-col gap-2">
      {isActive && (
        <Button
          size="lg"
          fullWidth
          disabled={!online}
          onClick={() => onCheckout(ticket, spot)}
        >
          Selesai &amp; Bayar
        </Button>
      )}
      {isAdmin && (isActive || isCompleted) && (
        <Button
          variant="ghost"
          fullWidth
          disabled={!online || busy}
          leftIcon={isCompleted ? <ReceiptText className="h-4 w-4" /> : <Undo2 className="h-4 w-4" />}
          onClick={() => {
            setShowCancel(true)
            setServerError(null)
          }}
          className="text-danger hover:bg-danger/10"
        >
          {isCompleted ? 'Batalkan transaksi' : 'Batalkan tiket'}
        </Button>
      )}
    </div>
  ) : (
    isAdmin && spot ? (
      <Button
        size="lg"
        fullWidth
        disabled={!online || busy}
        loading={activating}
        onClick={() => setConfirmActivate(true)}
      >
        Aktifkan kembali
      </Button>
    ) : undefined
  )

  return (
    <Sheet open={open} onClose={onClose} title={title} footer={footer}>
      {ticket ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-ink">
                {ticket.customer_name.trim() || 'Tanpa nama'}
              </p>
              <p className="mt-0.5 font-mono text-xs text-muted">{ticket.code}</p>
            </div>
            <StatusBadge ticket={ticket} />
          </div>

          {isActive && running && (
            <div className="rounded-control border border-teal/30 bg-teal-soft/60 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-medium text-teal">
                <Clock3 className="h-4 w-4" aria-hidden="true" />
                Durasi berjalan
              </div>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                {formatDuration(running.durationMinutes)}
              </p>
              <p className="mt-1 text-sm text-muted">
                Perkiraan biaya{' '}
                <span className="font-semibold tabular-nums text-ink">{formatRupiah(running.total)}</span>
              </p>
            </div>
          )}

          {(isCompleted || isCancelled) && (
            <div className="rounded-control border border-line bg-canvas px-4 py-3">
              <p className="text-sm text-muted">Total tercatat</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                {ticket.total_amount ? formatRupiah(ticket.total_amount) : '—'}
              </p>
              {ticket.billable_hours != null && (
                <p className="mt-1 text-xs text-muted">
                  Ditagihkan {ticket.billable_hours} jam
                  {ticket.duration_minutes != null
                    ? ` · durasi ${formatDuration(ticket.duration_minutes)}`
                    : ''}
                </p>
              )}
            </div>
          )}

          <div className="divide-y divide-line rounded-control border border-line px-3.5">
            <InfoRow label="Masuk">{enteredLabel(ticket.entered_at)}</InfoRow>
            {ticket.exited_at && <InfoRow label="Keluar">{enteredLabel(ticket.exited_at)}</InfoRow>}
            {isActive && <InfoRow label="Tarif">{formatRupiah(ticket.rate_per_hour)}/jam</InfoRow>}
            <InfoRow label="Petugas">
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                {ticket.created_by_profile?.display_name ||
                  ticket.created_by_profile?.username ||
                  '—'}
              </span>
            </InfoRow>
            {ticket.note.trim() && <InfoRow label="Catatan">{ticket.note}</InfoRow>}
          </div>

          {isActive && (
            <p className="flex items-start gap-2 text-xs text-muted">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Tarif dikunci saat tiket dibuat. Angka final dihitung server saat checkout.
            </p>
          )}

          {isCancelled && (
            <div className="rounded-control border border-danger/20 bg-danger/5 px-3.5 py-3">
              <p className="text-sm font-semibold text-danger">Dibatalkan</p>
              {ticket.cancel_reason && (
                <p className="mt-1 text-sm text-ink">{ticket.cancel_reason}</p>
              )}
              <p className="mt-1 text-xs text-muted">
                {ticket.cancelled_by_profile?.display_name ||
                  ticket.cancelled_by_profile?.username ||
                  'Admin'}
                {ticket.cancelled_at ? ` · ${enteredLabel(ticket.cancelled_at)}` : ''}
              </p>
              {ticket.total_amount != null && (
                <p className="mt-1 text-xs text-muted">
                  Transaksi masuk akan dibatalkan, bukan dihapus.
                </p>
              )}
            </div>
          )}

          {showCancel && (
            <div className="rounded-control border border-danger/30 bg-danger/5 px-3.5 py-3">
              <label htmlFor="cancel-reason" className="text-sm font-medium text-ink">
                Alasan pembatalan
              </label>
              <textarea
                id="cancel-reason"
                rows={3}
                maxLength={200}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Minimal 5 karakter"
                disabled={busy}
                className="mt-1.5 w-full resize-none rounded-control border border-line bg-surface px-3 py-2.5 text-base text-ink placeholder:text-muted/70 focus:border-danger focus:outline-none focus:ring-2 focus:ring-danger/20"
              />
              <p className={cn('mt-1 text-xs', reasonTooShort ? 'text-muted' : 'text-teal')}>
                {reason.trim().length}/5 karakter minimal
              </p>
              {isCompleted && (
                <p className="mt-2 text-xs font-medium text-danger">
                  Transaksi masuk akan dibatalkan, bukan dihapus.
                </p>
              )}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="secondary"
                  fullWidth
                  disabled={busy}
                  onClick={() => {
                    setShowCancel(false)
                    setReason('')
                    setServerError(null)
                  }}
                >
                  Batal
                </Button>
                <Button
                  variant="danger"
                  fullWidth
                  disabled={!online || busy || reasonTooShort}
                  onClick={handleAskCancel}
                >
                  Lanjutkan
                </Button>
              </div>
            </div>
          )}

          {serverError && (
            <div className="rounded-control bg-danger/10 px-3 py-2.5 text-sm text-danger" role="alert">
              {serverError}
            </div>
          )}

          {!online && (
            <p className="text-sm text-danger" role="status">
              Koneksi terputus. Mutasi dinonaktifkan sampai online.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-control border border-line bg-canvas px-4 py-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Lock className="h-4 w-4 text-muted" aria-hidden="true" />
              Tempat ini nonaktif
            </p>
            <p className="mt-1 text-sm text-muted">
              Tempat nonaktif tidak bisa dijual. Aktifkan kembali agar bisa menerima tiket baru.
            </p>
          </div>

          {serverError && (
            <div className="rounded-control bg-danger/10 px-3 py-2.5 text-sm text-danger" role="alert">
              {serverError}
            </div>
          )}

          {!isAdmin && (
            <p className="text-sm text-muted">Hubungi admin untuk mengaktifkan tempat ini.</p>
          )}

          {!online && (
            <p className="text-sm text-danger" role="status">
              Koneksi terputus. Mutasi dinonaktifkan sampai online.
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() => void handleCancel()}
        title="Batalkan tiket?"
        description={
          isCompleted
            ? 'Transaksi masuk akan dibatalkan, bukan dihapus.'
            : 'Tiket aktif akan dibatalkan dan tempat menjadi kosong. Alasan tetap tercatat.'
        }
        confirmLabel="Batalkan"
        tone="danger"
        loading={cancelTicket.isPending}
      />

      <ConfirmDialog
        open={confirmActivate}
        onClose={() => setConfirmActivate(false)}
        onConfirm={() => void handleActivate()}
        title="Aktifkan tempat?"
        description={`Tempat ${spotNumber} akan bisa dijual kembali.`}
        confirmLabel="Aktifkan"
        tone="primary"
        loading={activating}
      />
    </Sheet>
  )
}
