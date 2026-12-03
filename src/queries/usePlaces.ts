import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invalidateTicketData, keys } from '@/queries/keys'
import {
  cancelTicket,
  completeTicket,
  createTicket,
  fetchPlaces,
  fetchTicketById,
  fetchTicketHistory,
  quoteTicket,
  setSpotActive,
  updateTicketInfo,
  type CancelTicketInput,
  type CompleteTicketInput,
  type CreateTicketInput,
  type PlaceView,
  type SetSpotActiveInput,
  type TicketHistoryFilters,
  type UpdateTicketInfoInput,
} from '@/services/ticketService'

export type {
  CancelTicketInput,
  CompleteTicketInput,
  CreateTicketInput,
  PlaceView,
  SetSpotActiveInput,
  TicketHistoryFilters,
  UpdateTicketInfoInput,
}

export function usePlaces() {
  return useQuery({
    queryKey: keys.places(),
    queryFn: fetchPlaces,
  })
}

export function useTicketHistory(filters: TicketHistoryFilters = {}) {
  return useQuery({
    queryKey: keys.ticketHistory(filters),
    queryFn: () => fetchTicketHistory(filters),
  })
}

export function useTicket(ticketId: string | null | undefined) {
  return useQuery({
    queryKey: keys.ticket(ticketId ?? ''),
    queryFn: () => fetchTicketById(ticketId as string),
    enabled: Boolean(ticketId),
  })
}

export function useCreateTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTicketInput) => createTicket(input),
    onSuccess: () => invalidateTicketData(queryClient),
  })
}

export function useQuoteTicket() {
  return useMutation({
    mutationFn: (ticketId: string) => quoteTicket(ticketId),
  })
}

export function useCompleteTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CompleteTicketInput) => completeTicket(input),
    onSuccess: () => invalidateTicketData(queryClient),
  })
}

export function useCancelTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CancelTicketInput) => cancelTicket(input),
    onSuccess: () => invalidateTicketData(queryClient),
  })
}

export function useSetSpotActive() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SetSpotActiveInput) => setSpotActive(input),
    onSuccess: () => invalidateTicketData(queryClient),
  })
}

export function useUpdateTicketInfo() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: UpdateTicketInfoInput) => updateTicketInfo(input),
    onSuccess: () => invalidateTicketData(queryClient),
  })
}
