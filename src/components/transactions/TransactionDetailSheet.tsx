import { useEffect, useState, type ReactNode } from 'react'
import { Ban, Pencil, ReceiptText, RotateCcw, Ticket } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { useTransactionAudit, useVoidTransaction } from '@/queries/useTransactions'
import { toast } from '@/context/ToastProvider'
import { formatRupiah } from '@/lib/currency'
import { formatDateLong, formatTime, toISODate } from '@/lib/date'
import { messageFromError } from '@/lib/errors'
import { cn } from '@/lib/utils'
import type { TransactionAuditAction } from '@/types'
import type { TransactionWithRelations } from '@/services/transactionService'

export interface TransactionDetailSheetProps {
  open: boolean
  onClose: () => void
  transaction: TransactionWithRelations | null
  isAdmin: boolean
  online: boolean
  onEdit: (transaction: TransactionWithRelations) => void
  onVoided: () => void
}

const AUDIT_LABEL: Record<TransactionAuditAction, string> = {
  insert: 'Dicatat',
  update: 'Diubah',
  void: 'Dibatalkan',
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <span className="shrink-0 text-sm text-muted">{label}</span>
      <span className="text-right text-sm font-medium text-ink">{children}</span>
    </div>
  )
}

function timestamp(iso: string): string {
  const dateISO = toISODate(new Date(iso))
  return `${formatDateLong(dateISO)} · ${formatTime(iso)}`
}

export function TransactionDetailSheet({
  open,
  onClose,
  transaction,
  isAdmin,
  online,
  onEdit,
  onVoided,
}: TransactionDetailSheetProps) {
  const voidMutation = useVoidTransaction()
  const auditQuery = useTransactionAudit(open ? transaction?.id : null)

  const [showVoid, setShowVoid] = useState(false)
  const [reason, setReason] = useState('')
  const [confirmVoid, setConfirmVoid] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setShowVoid(false)
    setReason('')
    setConfirmVoid(false)
    setError(null)
  }, [open, transaction?.id])

  if (!transaction) {
    return null
  }

  const isIncome = transaction.type === 'in'
  const isVoided = Boolean(transaction.voided_at)
  const isTicketTransaction = Boolean(transaction.ticket_id)
  const canManage = isAdmin && !isTicketTransaction && !isVoided
  const reasonTooShort = reason.trim().length < 5
  const categoryName = transaction.category?.name ?? 'Tanpa kategori'
  const officer =
    transaction.created_by_profile?.display_name ||
    transaction.created_by_profile?.username ||
    '—'
  const editor =
    transaction.updated_by_profile?.display_name ||
    transaction.updated_by_profile?.username ||
    ''
  const wasEdited = editor.length > 0 && transaction.updated_at !== transaction.created_at
  const ticketLabel = transaction.ticket
    ? `${transaction.ticket.code}${transaction.spot?.number ? ` · Tempat ${transaction.spot.number}` : ''}`
    : ''

  async function handleVoid() {
    if (!transaction) return
    setError(null)
    try {
      await voidMutation.mutateAsync({ id: transaction.id, reason: reason.trim() })
      toast.success('Transaksi dibatalkan, bukan dihapus.')
      setConfirmVoid(false)
      onVoided()
    } catch (voidError) {
      setConfirmVoid(false)
      setError(messageFromError(voidError))
    }
  }

  const footer = canManage ? (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        fullWidth
        size="lg"
        leftIcon={<Pencil className="h-4 w-4" />}
        onClick={() => onEdit(transaction)}
        disabled={!online || showVoid}
      >
        Edit transaksi
      </Button>
      {!showVoid && (
        <Button
          variant="ghost"
          fullWidth
          leftIcon={<Ban className="h-4 w-4" />}
          onClick={() => {
            setShowVoid(true)
            setError(null)
          }}
          disabled={!online}
          className="text-danger hover:bg-danger/10"
        >
          Batalkan transaksi
        </Button>
      )}
    </div>
  ) : undefined

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Detail Transaksi"
      footer={footer}
      description={isTicketTransaction ? 'Transaksi tiket dibuat otomatis saat checkout.' : undefined}
    >
      <div className="space-y-4">
        <div className="rounded-control border border-line bg-canvas px-4 py-3">
          <div className="flex items-center gap-2">
            <Badge tone={isIncome ? 'teal' : 'danger'}>{isIncome ? 'Masuk' : 'Keluar'}</Badge>
            {isVoided && <Badge tone="danger">Dibatalkan</Badge>}
            {isTicketTransaction && (
              <Badge tone="gold">
                <Ticket className="h-3 w-3" aria-hidden="true" />
                Tiket
              </Badge>
            )}
          </div>
          <p
            className={cn(
              'mt-2 text-2xl font-bold tabular-nums',
              isVoided ? 'text-muted line-through' : isIncome ? 'text-teal' : 'text-danger',
            )}
          >
            {isIncome ? '+' : '−'} {formatRupiah(transaction.amount)}
          </p>
          <p className="mt-0.5 text-sm text-muted">{categoryName}</p>
        </div>

        <div className="divide-y divide-line rounded-control border border-line px-3.5">
          <InfoRow label="Tanggal">{formatDateLong(transaction.date)}</InfoRow>
          {transaction.note.trim() && <InfoRow label="Catatan">{transaction.note}</InfoRow>}
          {isTicketTransaction && (
            <InfoRow label="Tiket">
              <span className="inline-flex items-center gap-1.5">
                <ReceiptText className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                {ticketLabel}
              </span>
            </InfoRow>
          )}
          <InfoRow label="Dicatat oleh">
            {officer}
            <span className="block text-xs font-normal text-muted">
              {timestamp(transaction.created_at)}
            </span>
          </InfoRow>
          {wasEdited && (
            <InfoRow label="Diubah oleh">
              {editor}
              <span className="block text-xs font-normal text-muted">
                {timestamp(transaction.updated_at)}
              </span>
            </InfoRow>
          )}
          {isVoided && (
            <InfoRow label="Dibatalkan oleh">
              {transaction.voided_by_profile?.display_name ||
                transaction.voided_by_profile?.username ||
                '—'}
              {transaction.voided_at && (
                <span className="block text-xs font-normal text-muted">
                  {timestamp(transaction.voided_at)}
                </span>
              )}
            </InfoRow>
          )}
        </div>

        {isVoided && (
          <div className="rounded-control border border-danger/20 bg-danger/5 px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-danger">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Transaksi dibatalkan
            </p>
            <p className="mt-1 text-sm text-ink">
              {transaction.void_reason?.trim() || 'Tanpa alasan.'}
            </p>
            <p className="mt-1 text-xs text-muted">
              Tidak dihitung di saldo, laba, dan laporan.
            </p>
          </div>
        )}

        {showVoid && !isVoided && (
          <div className="rounded-control border border-danger/30 bg-danger/5 px-3.5 py-3">
            <label htmlFor="void-reason" className="text-sm font-medium text-ink">
              Alasan pembatalan
            </label>
            <textarea
              id="void-reason"
              rows={3}
              maxLength={200}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Minimal 5 karakter"
              disabled={voidMutation.isPending}
              className="mt-1.5 w-full resize-none rounded-control border border-line bg-surface px-3 py-2.5 text-base text-ink placeholder:text-muted/70 focus:border-danger focus:outline-none focus:ring-2 focus:ring-danger/20"
            />
            <p className={cn('mt-1 text-xs', reasonTooShort ? 'text-muted' : 'text-teal')}>
              {reason.trim().length}/5 karakter minimal
            </p>
            <p className="mt-2 text-xs font-medium text-danger">
              Transaksi tidak dihapus, hanya dibatalkan.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Button
                variant="secondary"
                fullWidth
                disabled={voidMutation.isPending}
                onClick={() => {
                  setShowVoid(false)
                  setReason('')
                  setError(null)
                }}
              >
                Batal
              </Button>
              <Button
                variant="danger"
                fullWidth
                disabled={!online || voidMutation.isPending || reasonTooShort}
                onClick={() => setConfirmVoid(true)}
              >
                Lanjutkan
              </Button>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-control bg-danger/10 px-3 py-2.5 text-sm text-danger" role="alert">
            {error}
          </div>
        )}

        {isTicketTransaction && (
          <p className="text-xs text-muted">
            Transaksi tiket dikelola dari halaman Tempat, termasuk pembatalan/refund.
          </p>
        )}

        {!isAdmin && (
          <p className="text-xs text-muted">Hanya admin yang bisa mengubah atau membatalkan transaksi.</p>
        )}

        {!online && (
          <p className="text-sm text-danger" role="status">
            Koneksi terputus. Mutasi dinonaktifkan sampai online.
          </p>
        )}

        <section className="space-y-2" aria-label="Riwayat audit transaksi">
          <h3 className="text-sm font-semibold text-ink">Riwayat</h3>
          {auditQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : auditQuery.isError ? (
            <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-canvas px-3 py-2.5">
              <p className="text-xs text-muted">Riwayat gagal dimuat.</p>
              <Button
                variant="ghost"
                size="md"
                onClick={() => void auditQuery.refetch()}
                className="text-teal"
              >
                Coba lagi
              </Button>
            </div>
          ) : (auditQuery.data?.length ?? 0) === 0 ? (
            <p className="text-xs text-muted">Belum ada riwayat audit.</p>
          ) : (
            <ol className="space-y-2">
              {auditQuery.data?.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-start gap-2.5 rounded-control border border-line bg-surface px-3 py-2.5"
                >
                  <span
                    className={cn(
                      'mt-1 h-2 w-2 shrink-0 rounded-full',
                      entry.action === 'void'
                        ? 'bg-danger'
                        : entry.action === 'update'
                          ? 'bg-gold'
                          : 'bg-teal',
                    )}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">
                      {AUDIT_LABEL[entry.action]}
                      <span className="font-normal text-muted">
                        {' '}
                        oleh{' '}
                        {entry.actor_profile?.display_name ||
                          entry.actor_profile?.username ||
                          'Pengguna'}
                      </span>
                    </p>
                    <p className="text-xs text-muted">{timestamp(entry.created_at)}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirmVoid}
        onClose={() => setConfirmVoid(false)}
        onConfirm={() => void handleVoid()}
        title="Batalkan transaksi?"
        description="Transaksi tidak dihapus, hanya dibatalkan. Saldo dan laba akan menyesuaikan."
        confirmLabel="Batalkan"
        tone="danger"
        loading={voidMutation.isPending}
      />
    </Sheet>
  )
}
