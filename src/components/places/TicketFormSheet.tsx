import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Lock } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useCreateTicket } from '@/queries/usePlaces'
import { toast } from '@/context/ToastProvider'
import { formatRupiah } from '@/lib/currency'
import { messageFromError } from '@/lib/errors'
import { MAX_NAME, MAX_NOTE } from '@/lib/utils'
import type { PlaceView } from '@/services/ticketService'
import type { Ticket } from '@/types'

const ticketFormSchema = z.object({
  spotId: z.string().min(1, 'Pilih tempat dulu.'),
  customerName: z.string().max(MAX_NAME, `Nama maksimal ${MAX_NAME} karakter.`),
  note: z.string().max(MAX_NOTE, `Catatan maksimal ${MAX_NOTE} karakter.`),
})

type TicketFormValues = z.infer<typeof ticketFormSchema>

const FORM_ID = 'ticket-form'

export interface TicketFormSheetProps {
  open: boolean
  onClose: () => void
  emptyPlaces: PlaceView[]
  initialSpotId: string | null
  hourlyRate: number
  isAdmin: boolean
  online: boolean
  onCreated: (ticket: Ticket, spotNumber: number) => void
  onRefresh: () => void
  onSetSpotActive: (spotId: string, active: boolean) => Promise<void>
}

export function TicketFormSheet({
  open,
  onClose,
  emptyPlaces,
  initialSpotId,
  hourlyRate,
  isAdmin,
  online,
  onCreated,
  onRefresh,
  onSetSpotActive,
}: TicketFormSheetProps) {
  const createTicket = useCreateTicket()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmDeactivate, setConfirmDeactivate] = useState(false)

  const defaultValues = useMemo<TicketFormValues>(
    () => ({ spotId: initialSpotId ?? '', customerName: '', note: '' }),
    [initialSpotId],
  )

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    defaultValues,
  })

  const selectedSpotId = watch('spotId')
  const noteValue = watch('note')
  const selectedPlace = emptyPlaces.find((place) => place.spot.id === selectedSpotId) ?? null

  useEffect(() => {
    if (!open) return
    reset({ spotId: initialSpotId ?? '', customerName: '', note: '' })
    setServerError(null)
    setConfirmDeactivate(false)
    const timer = window.setTimeout(() => setFocus('customerName'), 120)
    return () => window.clearTimeout(timer)
  }, [open, initialSpotId, reset, setFocus])

  async function onSubmit(values: TicketFormValues) {
    if (!online) {
      setServerError('Koneksi terputus. Coba lagi setelah online.')
      return
    }

    setServerError(null)
    try {
      const ticket = await createTicket.mutateAsync({
        spotId: values.spotId,
        customerName: values.customerName.trim(),
        note: values.note.trim(),
      })
      const spotNumber =
        emptyPlaces.find((place) => place.spot.id === values.spotId)?.spot.number ??
        ticket.spot?.number ??
        0
      toast.success(`Tiket tempat ${spotNumber} dimulai`)
      onCreated(ticket, spotNumber)
    } catch (error) {
      setServerError(messageFromError(error))
      onRefresh()
    }
  }

  async function handleDeactivate() {
    if (!selectedSpotId) return
    setServerError(null)
    try {
      await onSetSpotActive(selectedSpotId, false)
      toast.success(`Tempat ${selectedPlace?.spot.number ?? ''} dinonaktifkan.`)
      setConfirmDeactivate(false)
      onClose()
    } catch (error) {
      setConfirmDeactivate(false)
      setServerError(messageFromError(error))
      onRefresh()
    }
  }

  const busy = isSubmitting || createTicket.isPending
  const spotNumber = selectedPlace?.spot.number

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={spotNumber ? `Tiket Tempat ${spotNumber}` : 'Jual Tiket'}
      description="Isi nama pelanggan bila perlu, lalu mulai tiket."
      footer={
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            form={FORM_ID}
            size="lg"
            fullWidth
            loading={busy}
            disabled={!online || emptyPlaces.length === 0}
          >
            Mulai Tiket
          </Button>
          <Button type="button" variant="ghost" fullWidth onClick={onClose} disabled={busy}>
            Batal
          </Button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {emptyPlaces.length === 0 ? (
          <div className="rounded-control border border-line bg-canvas px-3.5 py-3 text-sm text-muted">
            Semua tempat sedang terisi atau nonaktif. Selesaikan tiket lain lebih dulu.
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ticket-spot" className="text-sm font-medium text-ink">
              Tempat<span className="ml-0.5 text-danger">*</span>
            </label>
            <select
              id="ticket-spot"
              {...register('spotId')}
              disabled={busy}
              className="min-h-12 w-full rounded-control border border-line bg-surface px-3.5 text-base text-ink focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
            >
              <option value="">Pilih tempat</option>
              {emptyPlaces.map((place) => (
                <option key={place.spot.id} value={place.spot.id}>
                  Tempat {place.spot.number}
                </option>
              ))}
            </select>
            {errors.spotId?.message && (
              <p className="text-xs text-danger" role="status">
                {errors.spotId.message}
              </p>
            )}
          </div>
        )}

        <div className="rounded-control border border-line bg-canvas px-3.5 py-3">
          <p className="text-sm font-semibold text-ink tabular-nums">
            {formatRupiah(hourlyRate)}/jam
          </p>
          <p className="mt-0.5 text-xs text-muted">Minimal 1 jam. Tarif dikunci saat tiket dibuat.</p>
        </div>

        <Input
          label="Nama pelanggan (opsional)"
          placeholder="Contoh: Pak Budi"
          maxLength={MAX_NAME}
          autoComplete="off"
          disabled={busy}
          error={errors.customerName?.message}
          {...register('customerName')}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ticket-note" className="text-sm font-medium text-ink">
            Catatan (opsional)
          </label>
          <textarea
            id="ticket-note"
            rows={3}
            maxLength={MAX_NOTE}
            placeholder="Contoh: bawa 2 joran"
            disabled={busy}
            className="w-full resize-none rounded-control border border-line bg-surface px-3.5 py-3 text-base text-ink placeholder:text-muted/70 focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
            {...register('note')}
          />
          <div className="flex items-center justify-between gap-2">
            {errors.note?.message ? (
              <p className="text-xs text-danger" role="status">
                {errors.note.message}
              </p>
            ) : (
              <span />
            )}
            <span className="text-xs tabular-nums text-muted">
              {noteValue.length}/{MAX_NOTE}
            </span>
          </div>
        </div>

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

        {isAdmin && selectedPlace && (
          <Button
            type="button"
            variant="ghost"
            fullWidth
            leftIcon={<Lock className="h-4 w-4" />}
            onClick={() => setConfirmDeactivate(true)}
            disabled={busy || !online}
            className="text-danger hover:bg-danger/10"
          >
            Nonaktifkan tempat {selectedPlace.spot.number}
          </Button>
        )}
      </form>

      <ConfirmDialog
        open={confirmDeactivate}
        onClose={() => setConfirmDeactivate(false)}
        onConfirm={() => void handleDeactivate()}
        title="Nonaktifkan tempat?"
        description={`Tempat ${spotNumber ?? ''} tidak akan bisa dijual sampai diaktifkan kembali.`}
        confirmLabel="Nonaktifkan"
        tone="danger"
        loading={busy}
      />
    </Sheet>
  )
}
