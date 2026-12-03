import { Link } from 'react-router-dom'
import { MapPin, ReceiptText } from 'lucide-react'
import { Card } from '@/components/ui/Card'

export function QuickActions() {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Link
        to="/tempat?action=new"
        className="group block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
      >
        <Card
          padded
          className="flex min-h-[88px] h-full items-center gap-3 transition-colors duration-150 group-hover:border-teal/40 group-active:bg-teal-soft/30"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-soft text-teal" aria-hidden="true">
            <MapPin className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-ink">Jual Tiket</span>
            <span className="block text-xs text-muted">Mulai dari peta tempat</span>
          </span>
        </Card>
      </Link>

      <Link
        to="/transaksi?action=new"
        className="group block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
      >
        <Card
          padded
          className="flex min-h-[88px] h-full items-center gap-3 transition-colors duration-150 group-hover:border-teal/40 group-active:bg-teal-soft/30"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-canvas text-ink border border-line" aria-hidden="true">
            <ReceiptText className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-ink">Catat Transaksi</span>
            <span className="block text-xs text-muted">Masuk atau keluar manual</span>
          </span>
        </Card>
      </Link>
    </div>
  )
}
