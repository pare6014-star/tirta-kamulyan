import { Home, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="min-h-dvh bg-canvas flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-teal-soft text-teal">
          <SearchX className="h-8 w-8" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold text-teal mb-2">404</p>
        <h1 className="text-2xl font-bold text-ink">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm text-muted">
          Halaman yang kamu cari tidak ada atau sudah dipindahkan.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            to="/"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-control bg-teal px-5 py-3 text-sm font-semibold text-white hover:bg-teal/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            Kembali ke Beranda
          </Link>
        </div>
      </div>
    </div>
  )
}
