import { NavLink } from 'react-router-dom'
import { Home, Map, Receipt, ChartColumn, Settings, LogOut } from 'lucide-react'
import { cn } from '@/lib/utils'

const items = [
  { to: '/', label: 'Beranda', icon: Home, end: true },
  { to: '/tempat', label: 'Tempat', icon: Map, end: false },
  { to: '/transaksi', label: 'Transaksi', icon: Receipt, end: false },
  { to: '/laporan', label: 'Laporan', icon: ChartColumn, end: false },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings, end: false },
]

export interface DesktopSidebarProps {
  businessName: string
  displayName: string
  username: string
  onLogout: () => void
}

export function DesktopSidebar({ businessName, displayName, username, onLogout }: DesktopSidebarProps) {
  return (
    <aside className="hidden lg:flex lg:w-[232px] lg:shrink-0 lg:flex-col lg:border-r lg:border-line lg:bg-surface lg:min-h-dvh">
      <div className="px-5 py-5 border-b border-line">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal text-white font-bold text-sm">
            TK
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-ink truncate">{businessName || 'Tirta Kamulyan'}</p>
            <p className="text-xs text-muted truncate">Kas & Tiket</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Navigasi utama">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-control px-3 py-2.5 text-sm font-medium transition-colors min-h-11',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                  isActive ? 'bg-teal-soft text-teal' : 'text-muted hover:bg-canvas hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" strokeWidth={isActive ? 2.2 : 1.8} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="border-t border-line px-4 py-4">
        <div className="flex items-center gap-3 mb-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal text-sm font-semibold">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink truncate">{displayName}</p>
            <p className="text-xs text-muted truncate">@{username}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-2 rounded-control px-3 py-2.5 text-sm text-muted hover:bg-canvas hover:text-danger transition-colors min-h-11"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </aside>
  )
}
