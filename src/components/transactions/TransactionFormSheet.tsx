import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { CurrencyInput } from '@/components/ui/CurrencyInput'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useCreateTransaction, useUpdateTransaction } from '@/queries/useTransactions'
import { toast } from '@/context/ToastProvider'
import { todayISO } from '@/lib/date'
import { messageFromError } from '@/lib/errors'
import { MAX_AMOUNT, MAX_NOTE } from '@/lib/utils'
import type { Category, TransactionType } from '@/types'
import type { TransactionWithRelations } from '@/services/transactionService'

const transactionSchema = z.object({
  type: z.enum(['in', 'out']),
  amount: z
    .number()
    .min(1, 'Nominal minimal Rp 1.')
    .max(MAX_AMOUNT, 'Nominal terlalu besar.'),
  categoryId: z.string().min(1, 'Pilih kategori.'),
  date: z
    .string()
    .min(1, 'Tanggal wajib diisi.')
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'),
  note: z.string().max(MAX_NOTE, `Catatan maksimal ${MAX_NOTE} karakter.`),
})

type TransactionFormValues = z.infer<typeof transactionSchema>

const TYPE_OPTIONS: Array<{ value: TransactionType; label: string }> = [
  { value: 'in', label: 'Masuk' },
  { value: 'out', label: 'Keluar' },
]

const FORM_ID = 'transaction-form'

export interface TransactionFormSheetProps {
  open: boolean
  onClose: () => void
  transaction: TransactionWithRelations | null
  categories: Category[]
  online: boolean
  onSaved: (transaction: TransactionWithRelations) => void
}

export function TransactionFormSheet({
  open,
  onClose,
  transaction,
  categories,
  online,
  onSaved,
}: TransactionFormSheetProps) {
  const createTransaction = useCreateTransaction()
  const updateTransaction = useUpdateTransaction()
  const [serverError, setServerError] = useState<string | null>(null)
  const editingId = transaction?.id ?? null

  const defaultValues = useMemo<TransactionFormValues>(
    () => ({
      type: 'in',
      amount: 0,
      categoryId: '',
      date: todayISO(),
      note: '',
    }),
    [],
  )

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues,
  })

  const typeValue = watch('type')
  const noteValue = watch('note') ?? ''

  const availableCategories = useMemo(
    () => categories.filter((category) => category.type === typeValue),
    [categories, typeValue],
  )

  useEffect(() => {
    if (!open) return
    reset(
      transaction
        ? {
            type: transaction.type,
            amount: transaction.amount,
            categoryId: transaction.category_id,
            date: transaction.date,
            note: transaction.note,
          }
        : {
            type: 'in',
            amount: 0,
            categoryId: '',
            date: todayISO(),
            note: '',
          },
    )
    setServerError(null)
    // Reset hanya saat sheet dibuka atau transaksi yang diedit berganti.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingId, reset])

  function handleTypeChange(nextType: TransactionType) {
    setValue('type', nextType, { shouldValidate: true, shouldDirty: true })
    const current = categories.find((category) => category.id === getValues('categoryId'))
    if (current && current.type !== nextType) {
      setValue('categoryId', '', { shouldValidate: false })
    }
  }

  async function onSubmit(values: TransactionFormValues) {
    if (!online) {
      setServerError('Koneksi terputus. Coba lagi setelah online.')
      return
    }

    const category = categories.find((item) => item.id === values.categoryId)
    if (!category || category.type !== values.type) {
      setError('categoryId', {
        type: 'manual',
        message: 'Pilih kategori yang sesuai dengan jenis transaksi.',
      })
      return
    }

    setServerError(null)
    const payload = {
      type: values.type,
      amount: Math.trunc(values.amount),
      categoryId: values.categoryId,
      date: values.date,
      note: values.note.trim(),
    }

    try {
      const result = transaction
        ? await updateTransaction.mutateAsync({ id: transaction.id, ...payload })
        : await createTransaction.mutateAsync(payload)
      toast.success(transaction ? 'Perubahan transaksi disimpan.' : 'Transaksi dicatat.')
      onSaved(result)
    } catch (error) {
      setServerError(messageFromError(error))
    }
  }

  const busy = isSubmitting || createTransaction.isPending || updateTransaction.isPending
  const isEditing = Boolean(transaction)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={isEditing ? 'Ubah Transaksi' : 'Catat Transaksi'}
      description={isEditing ? 'Perubahan tercatat di audit transaksi.' : 'Catat uang masuk atau keluar.'}
      footer={
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            form={FORM_ID}
            size="lg"
            fullWidth
            loading={busy}
            disabled={!online}
          >
            Simpan
          </Button>
          <Button type="button" variant="ghost" fullWidth onClick={onClose} disabled={busy}>
            Batal
          </Button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <SegmentedControl
          label="Jenis"
          options={TYPE_OPTIONS}
          value={typeValue}
          onChange={handleTypeChange}
        />

        <Controller
          control={control}
          name="amount"
          render={({ field }) => (
            <CurrencyInput
              label="Nominal"
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              error={errors.amount?.message}
              required
              disabled={busy}
              className="text-lg font-semibold tabular-nums"
            />
          )}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="transaction-category" className="text-sm font-medium text-ink">
            Kategori<span className="ml-0.5 text-danger">*</span>
          </label>
          <select
            id="transaction-category"
            disabled={busy}
            className="min-h-12 w-full rounded-control border border-line bg-surface px-3.5 text-base text-ink focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20"
            {...register('categoryId')}
          >
            <option value="">Pilih kategori</option>
            {availableCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
          {errors.categoryId?.message ? (
            <p className="text-xs text-danger" role="status">
              {errors.categoryId.message}
            </p>
          ) : availableCategories.length === 0 ? (
            <p className="text-xs text-muted">
              Belum ada kategori untuk jenis ini. Tambah kategori di Pengaturan.
            </p>
          ) : null}
        </div>

        <Input
          label="Tanggal"
          type="date"
          disabled={busy}
          error={errors.date?.message}
          required
          {...register('date')}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="transaction-note" className="text-sm font-medium text-ink">
            Catatan (opsional)
          </label>
          <textarea
            id="transaction-note"
            rows={3}
            maxLength={MAX_NOTE}
            placeholder="Contoh: penjualan warung siang"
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
      </form>
    </Sheet>
  )
}
