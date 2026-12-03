import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateTransactionData, keys } from '@/queries/keys'
import {
  createTransaction,
  fetchTransactionAudit,
  fetchTransactionById,
  fetchTransactions,
  updateTransaction,
  voidTransaction,
  type CreateTransactionInput,
  type TransactionFilters,
  type TransactionTicket,
  type TransactionWithRelations,
  type UpdateTransactionInput,
  type VoidTransactionInput,
} from '@/services/transactionService'

export type {
  CreateTransactionInput,
  TransactionFilters,
  TransactionTicket,
  TransactionWithRelations,
  UpdateTransactionInput,
  VoidTransactionInput,
}

export function useTransactions(filters: TransactionFilters = {}) {
  return useQuery({
    queryKey: keys.transactions(filters),
    queryFn: () => fetchTransactions(filters),
  })
}

export function useTransaction(transactionId: string | null | undefined) {
  return useQuery({
    queryKey: keys.transaction(transactionId ?? ''),
    queryFn: () => fetchTransactionById(transactionId as string),
    enabled: Boolean(transactionId),
  })
}

export function useTransactionAudit(transactionId: string | null | undefined) {
  return useQuery({
    queryKey: keys.transactionAudit(transactionId ?? ''),
    queryFn: () => fetchTransactionAudit(transactionId as string),
    enabled: Boolean(transactionId),
  })
}

export function useCreateTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTransactionInput) => createTransaction(input),
    onSuccess: () => invalidateTransactionData(queryClient),
  })
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateTransactionInput) => updateTransaction(input),
    onSuccess: () => invalidateTransactionData(queryClient),
  })
}

export function useVoidTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: VoidTransactionInput) => voidTransaction(input),
    onSuccess: () => invalidateTransactionData(queryClient),
  })
}
