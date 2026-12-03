import { NavLink } from 'react-router-dom'
import { Home, Map, Receipt, ChartColumn, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'

const items = [
  { to: '/', label: 'Beranda', icon: Home, end: true },
  { to: '/tempat', label: 'Tempat', icon: Map, end: false },
  { to: '/transaksi', label: 'Transaksi', icon: Receipt, end: false },
  { to: '/laporan', label: 'Laporan', icon: ChartColumn, end: false },
  { to: '/pengaturan', label: 'Pengaturan', icon: Settings, end: false },
]

export interface MobileTabBarProps {
  activeTicketCount?: number
}

export function MobileTabBar({ activeTicketCount = 0 }: MobileTabBarProps) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 backdrop-blur-sm lg:hidden"
      aria-label="Navigasi utama"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 px-2">
        {items.map((item) => {
          const Icon = item.icon
          const showBadge = item.to === '/tempat' && activeTicketCount > 0
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center gap-1 rounded-xl min-h-11 min-w-11 px-1 transition-colors',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal',
                  isActive ? 'text-teal' : 'text-muted hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      'relative inline-flex items-center justify-center rounded-full px-3 py-1 transition-colors',
                      isActive && 'bg-teal-soft',
                    )}
                  >
                    <Icon className="h-[22px] w-[22px]" aria-hidden="true" strokeWidth={isActive ? 2.2 : 1.8} />
                    {showBadge && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-teal text-white text-[10px] font-semibold leading-[18px] text-center tabular-nums">
                        {activeTicketCount > 99 ? '99+' : activeTicketCount}
                      </span>
                    )}
                  </span>
                  <span className={cn('text-[10px] leading-none', isActive ? 'font-semibold' : 'font-medium')}>
                    {item.label}
                  </span>
                  {isActive && <span className="sr-only">(halaman aktif)</span>}
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
