import { useAuth, type AuthContextValue } from '@/context/AuthProvider'

export type SessionValue = AuthContextValue

/**
 * Ringkasan session aktif. Sumber datanya AuthProvider (bukan cache server),
 * sehingga tidak ada duplikasi data server di React Query.
 */
export function useSession(): SessionValue {
  return useAuth()
}
