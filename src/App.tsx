import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AppShell } from '@/components/layout/AppShell'
import { useAuth } from '@/context/AuthProvider'
import { LoginPage } from '@/pages/LoginPage'
import { ChangePasswordPage } from '@/pages/ChangePasswordPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { PlacesPage } from '@/pages/PlacesPage'
import { TransactionsPage } from '@/pages/TransactionsPage'
import { ReportsPage } from '@/pages/ReportsPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { UsersPage } from '@/pages/UsersPage'
import { canManageUsers } from '@/lib/permissions'

function RequireAuth({ children }: { children: ReactNode }) {
  const { status, user } = useAuth()
  const location = useLocation()
  if (status === 'loading') {
    return <div className="min-h-dvh bg-canvas text-ink" />
  }
  if (status === 'inactive') {
    return <Navigate to="/login" replace state={{ message: 'Akun dinonaktifkan. Hubungi admin.' }} />
  }
  if (status !== 'ready' || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (user.profile.must_change_password && location.pathname !== '/ganti-password') {
    return <Navigate to="/ganti-password" replace />
  }
  return <>{children}</>
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { role } = useAuth()
  if (!canManageUsers(role)) return <Navigate to="/pengaturan" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/ganti-password"
        element={<RequireAuth><ChangePasswordPage /></RequireAuth>}
      />
      <Route
        element={
          <RequireAuth>
            <AppShell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/tempat" element={<PlacesPage />} />
        <Route path="/transaksi" element={<TransactionsPage />} />
        <Route path="/laporan" element={<ReportsPage />} />
        <Route path="/pengaturan" element={<SettingsPage />} />
        <Route
          path="/pengaturan/pengguna"
          element={<RequireAdmin><UsersPage /></RequireAdmin>}
        />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
