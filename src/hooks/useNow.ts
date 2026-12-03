import { useEffect, useState } from 'react'

/**
 * Satu sumber waktu untuk semua durasi tiket. Pakai satu hook di halaman
 * (mis. `useNow(30_000)`), lalu oper nilainya ke tile yang di-memo.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const interval = Math.max(1000, Math.trunc(intervalMs))
    const id = window.setInterval(() => setNow(Date.now()), interval)

    const refresh = () => setNow(Date.now())
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)

    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [intervalMs])

  return now
}
