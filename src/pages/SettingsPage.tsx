import { Link } from 'react-router-dom'
import { LogOut, Shield } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Skeleton } from '@/components/ui/Skeleton'
import { ErrorState } from '@/components/ui/ErrorState'
import { ProfileSection } from '@/components/settings/ProfileSection'
import { BusinessSection } from '@/components/settings/BusinessSection'
import { CategoryManager } from '@/components/settings/CategoryManager'
import { DataSection } from '@/components/settings/DataSection'
import { DangerZone } from '@/components/settings/DangerZone'
import { useAuth } from '@/context/AuthProvider'
import { useSettings } from '@/queries/useSettings'
import { canManageSettings, isAdmin } from '@/lib/permissions'
import { messageFromError } from '@/lib/errors'

export function SettingsPage() {
  const { user, role, signOut } = useAuth()
  const admin = canManageSettings(role)
  const settingsQuery = useSettings()

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Pengaturan" description="Akun, usaha, kategori, data." />

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-semibold text-muted">Akun</h2>
        <ProfileSection />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-semibold text-muted">Usaha</h2>
        {settingsQuery.isLoading ? (
          <Card className="p-4"><Skeleton className="h-24 w-full" /></Card>
        ) : settingsQuery.isError ? (
          <Card className="p-4"><ErrorState message={messageFromError(settingsQuery.error)} onRetry={() => void settingsQuery.refetch()} /></Card>
        ) : (
          <BusinessSection settings={settingsQuery.data ?? null} admin={admin} />
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-semibold text-muted">Kategori</h2>
        <CategoryManager admin={admin} />
      </section>

      {isAdmin(role) ? (
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-sm font-semibold text-muted">Pengguna</h2>
          <Card className="p-4">
            <Link to="/pengaturan/pengguna" className="flex min-h-11 items-center justify-between gap-2">
              <span className="flex items-center gap-2"><Shield size={18} aria-hidden /> Kelola Pengguna</span>
              <span className="text-sm text-muted">Admin →</span>
            </Link>
          </Card>
        </section>
      ) : null}

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-semibold text-muted">Data</h2>
        <DataSection />
      </section>

      {admin ? <DangerZone /> : null}

      <section className="flex flex-col gap-2">
        <h2 className="px-1 text-sm font-semibold text-muted">Keluar</h2>
        <Card className="p-4">
          <p className="mb-3 text-sm text-muted">Pengguna aktif: {user?.profile.display_name ?? '-'}</p>
          <Button variant="danger" className="w-full" onClick={() => void signOut()}>
            <LogOut size={16} aria-hidden /> Keluar
          </Button>
        </Card>
      </section>
    </div>
  )
}
