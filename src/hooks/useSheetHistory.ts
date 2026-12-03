import { useEffect, useRef } from 'react'

type CloseHandler = (...args: any[]) => void

export interface SheetHistoryOptions {
  open: boolean
  onClose?: CloseHandler
}

const SHEET_STATE_KEY = '__tirtaSheet'

function pushSheetState(): void {
  if (typeof window === 'undefined') return
  const currentState =
    typeof window.history.state === 'object' && window.history.state !== null
      ? (window.history.state as Record<string, unknown>)
      : {}
  window.history.pushState({ ...currentState, [SHEET_STATE_KEY]: true }, '')
}

function isSheetState(): boolean {
  if (typeof window === 'undefined') return false
  const state = window.history.state
  return Boolean(
    state && typeof state === 'object' && (state as Record<string, unknown>)[SHEET_STATE_KEY],
  )
}

/**
 * Saat sheet terbuka, dorong satu history entry. Tombol back menutup sheet
 * lebih dulu (bukan pindah halaman). Bisa dipanggil dengan (open, onClose)
 * atau ({ open, onClose }).
 */
export function useSheetHistory(open: boolean, onClose?: CloseHandler): void
export function useSheetHistory(options: SheetHistoryOptions): void
export function useSheetHistory(
  argument: boolean | SheetHistoryOptions,
  onClose?: CloseHandler,
): void {
  const isOpen = typeof argument === 'boolean' ? argument : argument.open
  const closeHandler = typeof argument === 'boolean' ? onClose : argument.onClose

  const closeRef = useRef<CloseHandler | undefined>(closeHandler)
  useEffect(() => {
    closeRef.current = closeHandler
  }, [closeHandler])

  useEffect(() => {
    if (!isOpen) return

    pushSheetState()
    let closedByBack = false

    const handlePopState = () => {
      if (closedByBack) return
      if (isSheetState()) return
      closedByBack = true
      closeRef.current?.()
    }

    window.addEventListener('popstate', handlePopState)

    return () => {
      window.removeEventListener('popstate', handlePopState)
      // Tutup lewat UI: buang entry yang kita dorong, tanpa memanggil onClose lagi.
      if (!closedByBack && isSheetState()) window.history.back()
    }
  }, [isOpen])
}
