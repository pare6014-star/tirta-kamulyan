import type { ReactNode } from 'react'
import { Toaster, toast } from 'sonner'

/**
 * Provider toast tunggal (Sonner). Semua notifikasi sukses/gagal lewat sini.
 * Toaster diletakkan di atas bottom nav agar tidak menutupi tombol.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        position="top-center"
        duration={3000}
        richColors
        closeButton
        offset={16}
        toastOptions={{
          style: { fontFamily: 'inherit' },
        }}
      />
    </>
  )
}

export { toast }

/** Akses toast tanpa harus mengimpor sonner langsung. */
export function useToast(): typeof toast {
  return toast
}
