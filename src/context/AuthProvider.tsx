import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { queryClient } from '@/lib/queryClient'
import { supabase } from '@/lib/supabase'
import {
  InactiveAccountError,
  changePassword as changePasswordService,
  fetchCurrentUser,
  signInWithUsername,
  signOut as signOutService,
  updateDisplayName as updateDisplayNameService,
} from '@/services/authService'
import type { AppUser, Role } from '@/types'

export type AuthStatus = 'loading' | 'signed-out' | 'ready' | 'inactive'

export interface AuthContextValue {
  status: AuthStatus
  user: AppUser | null
  role: Role | null
  signIn: (username: string, password: string) => Promise<AppUser>
  signOut: () => Promise<void>
  changePassword: (newPassword: string) => Promise<void>
  updateDisplayName: (displayName: string) => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [user, setUser] = useState<AppUser | null>(null)
  const mountedRef = useRef(true)

  const applyUser = useCallback((nextUser: AppUser | null, nextStatus: AuthStatus) => {
    if (!mountedRef.current) return
    setUser(nextUser)
    setStatus(nextStatus)
  }, [])

  const resolveUser = useCallback(async () => {
    try {
      const nextUser = await fetchCurrentUser()
      if (!mountedRef.current) return
      if (nextUser) {
        setUser(nextUser)
        setStatus('ready')
        return
      }

      // Session ada tetapi profil/membership tidak: anggap akun nonaktif.
      const { data } = await supabase.auth.getSession()
      const hasSession = Boolean(data.session)
      if (hasSession) {
        await supabase.auth.signOut()
        queryClient.clear()
      }
      if (!mountedRef.current) return
      setUser(null)
      setStatus(hasSession ? 'inactive' : 'signed-out')
    } catch (error) {
      if (error instanceof InactiveAccountError) {
        await supabase.auth.signOut()
        queryClient.clear()
        if (!mountedRef.current) return
        setUser(null)
        setStatus('inactive')
        return
      }
      if (!mountedRef.current) return
      setUser(null)
      setStatus('signed-out')
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    let cancelled = false

    void (async () => {
      const { data } = await supabase.auth.getSession()
      if (cancelled) return
      if (!data.session) {
        applyUser(null, 'signed-out')
        return
      }
      await resolveUser()
    })()

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (cancelled) return

      if (event === 'SIGNED_OUT' || !session) {
        setUser(null)
        setStatus((previous) => (previous === 'inactive' ? 'inactive' : 'signed-out'))
        queryClient.clear()
        return
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void resolveUser()
      }
    })

    return () => {
      cancelled = true
      mountedRef.current = false
      authListener.subscription.unsubscribe()
    }
  }, [applyUser, resolveUser])

  const signIn = useCallback(
    async (username: string, password: string) => {
      setStatus('loading')
      try {
        const nextUser = await signInWithUsername(username, password)
        applyUser(nextUser, 'ready')
        await queryClient.invalidateQueries()
        return nextUser
      } catch (error) {
        if (error instanceof InactiveAccountError) {
          applyUser(null, 'inactive')
        } else {
          applyUser(null, 'signed-out')
        }
        throw error
      }
    },
    [applyUser],
  )

  const signOut = useCallback(async () => {
    try {
      await signOutService()
    } finally {
      queryClient.clear()
      applyUser(null, 'signed-out')
    }
  }, [applyUser])

  const changePassword = useCallback(
    async (newPassword: string) => {
      await changePasswordService(newPassword)
      await resolveUser()
      await queryClient.invalidateQueries()
    },
    [resolveUser],
  )

  const updateDisplayName = useCallback(
    async (displayName: string) => {
      await updateDisplayNameService(displayName)
      await resolveUser()
    },
    [resolveUser],
  )

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      role: user?.membership.role ?? null,
      signIn,
      signOut,
      changePassword,
      updateDisplayName,
      refresh: resolveUser,
    }),
    [status, user, signIn, signOut, changePassword, updateDisplayName, resolveUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Hanya boleh dipanggil di level atas komponen (bukan di dalam callback/loop). */
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth harus dipakai di dalam AuthProvider.')
  return context
}
