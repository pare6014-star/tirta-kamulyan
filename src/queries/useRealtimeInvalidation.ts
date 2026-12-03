import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/context/AuthProvider'
import { supabase } from '@/lib/supabase'
import {
  invalidateSettingsData,
  invalidateTicketData,
  invalidateTransactionData,
  invalidateUsersData,
} from '@/queries/keys'

type InvalidationGroup = 'places' | 'transactions' | 'categories' | 'settings' | 'users'

const DEBOUNCE_MS = 300

/**
 * Satu channel realtime untuk seluruh aplikasi. Perubahan tabel Supabase
 * menginvalidasi query terkait setelah debounce 300 ms; cache tidak ditulis manual.
 */
export function useRealtimeInvalidation(enabled = true): void {
  const queryClient = useQueryClient()
  const { status } = useAuth()

  useEffect(() => {
    if (!enabled || status !== 'ready') return

    let timer: ReturnType<typeof setTimeout> | null = null
    const pending = new Set<InvalidationGroup>()

    const flush = () => {
      timer = null
      const groups = new Set(pending)
      pending.clear()

      if (groups.has('places')) {
        void invalidateTicketData(queryClient)
      }
      if (groups.has('transactions')) {
        void invalidateTransactionData(queryClient)
      }
      if (groups.has('categories')) {
        void queryClient.invalidateQueries({ queryKey: ['categories'] })
        void invalidateTransactionData(queryClient)
      }
      if (groups.has('settings')) {
        void invalidateSettingsData(queryClient)
      }
      if (groups.has('users')) {
        void invalidateUsersData(queryClient)
      }
    }

    const schedule = (group: InvalidationGroup) => {
      pending.add(group)
      if (timer) clearTimeout(timer)
      timer = setTimeout(flush, DEBOUNCE_MS)
    }

    const channel = supabase
      .channel('tirta-kamulyan-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'spots' },
        () => schedule('places'),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tickets' },
        () => schedule('places'),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions' },
        () => schedule('transactions'),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transaction_audit' },
        () => schedule('transactions'),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'categories' },
        () => schedule('categories'),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'settings' },
        () => schedule('settings'),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'workspace_members' },
        () => schedule('users'),
      )
      .subscribe()

    return () => {
      if (timer) clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [enabled, status, queryClient])
}
