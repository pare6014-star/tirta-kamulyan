import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { UserManager } from '@/components/settings/UserManager'

export function UsersPage() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Link
          to="/pengaturan"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line bg-surface"
          aria-label="Kembali ke Pengaturan"
        >
          <ArrowLeft size={18} aria-hidden />
        </Link>
        <PageHeader title="Kelola Pengguna" description="Admin & staff, role, status, reset password." className="flex-1" />
      </div>
      <UserManager />
    </div>
  )
}
