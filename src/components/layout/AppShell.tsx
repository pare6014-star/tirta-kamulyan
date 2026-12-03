import { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthProvider'
import { DesktopSidebar } from './DesktopSidebar'
import { MobileTabBar } from './MobileTabBar'
import { TopBar } from './TopBar'
import { OfflineBanner } from '@/components/ui/OfflineBanner'
import { useRealtimeInvalidation } from '@/queries/useRealtimeInvalidation'

function titleForPath(pathname: string): string {
  if (pathname === '/') return 'Beranda'
  if (pathname.startsWith('/tempat')) return 'Tempat'
  if (pathname.startsWith('/transaksi')) return 'Transaksi'
  if (pathname.startsWith('/laporan')) return 'Laporan'
  if (pathname.startsWith('/pengaturan/pengguna')) return 'Pengguna'
  if (pathname.startsWith('/pengaturan')) return 'Pengaturan'
  return 'Tirta Kamulyan'
}

export function AppShell() {
  const { user, signOut } = useAuth() as {
    user: { profile: { display_name: string; username: string }; settings?: { business_name: string } | null } | null
    signOut: () => void | Promise<void>
  }
  const location = useLocation()
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))

  useRealtimeInvalidation()

  useEffect(() => {
    function onOnline() { setIsOnline(true) }
    function onOffline() { setIsOnline(false) }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  const title = useMemo(() => titleForPath(location.pathname), [location.pathname])
  const displayName = user?.profile.display_name ?? 'Pengguna'
  const username = user?.profile.username ?? ''
  const businessName = user?.settings?.business_name ?? 'Tirta Kamulyan'

  return (
    <div className="min-h-dvh bg-canvas text-ink lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-surface focus:text-ink focus:px-4 focus:py-2 focus:rounded-control focus:border focus:border-line"
      >
        Lewati ke konten
      </a>

      <DesktopSidebar
        businessName={businessName}
        displayName={displayName}
        username={username}
        onLogout={() => void signOut()}
      />

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <OfflineBanner show={!isOnline} className="lg:hidden" />
        <TopBar title={title} displayName={displayName} isOnline={isOnline} />
        <OfflineBanner show={!isOnline} className="hidden lg:flex" />

        <main
          id="main-content"
          className="flex-1 min-w-0 px-4 pt-4 pb-[calc(64px+env(safe-area-inset-bottom,0px)+24px)] lg:px-6 lg:py-6 lg:pb-8"
        >
          <div className="mx-auto w-full max-w-[1120px]">
            <Outlet />
          </div>
        </main>

        <MobileTabBar />
      </div>
    </div>
  )
}
