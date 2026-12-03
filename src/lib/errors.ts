export const ERROR_MESSAGES: Record<string, string> = {
  SPOT_OCCUPIED: 'Tempat ini baru saja diisi user lain.',
  SPOT_INACTIVE: 'Tempat ini nonaktif.',
  SPOT_NOT_FOUND: 'Tempat tidak ditemukan.',
  SPOT_STILL_OCCUPIED: 'Tempat masih terisi; selesaikan atau batalkan tiket dulu.',
  TICKET_ALREADY_COMPLETED: 'Tiket ini sudah dibayar.',
  TICKET_NOT_ACTIVE: 'Tiket ini tidak aktif.',
  TICKET_NOT_FOUND: 'Tiket tidak ditemukan.',
  NOT_ADMIN: 'Hanya admin yang bisa melakukan aksi ini.',
  NOT_MEMBER: 'Akun tidak punya akses ke workspace ini.',
  INVALID_INPUT: 'Input tidak valid.',
  INVALID_REASON: 'Alasan minimal 5 karakter.',
  LAST_CATEGORY: 'Kategori aktif terakhir per jenis tidak bisa diarsipkan.',
  SYSTEM_CATEGORY: 'Kategori sistem tidak bisa diubah atau diarsipkan.',
  OFFLINE: 'Koneksi terputus. Coba lagi setelah online.',
  '23505': 'Data duplikat. Muat ulang lalu coba lagi.',
}

export function messageFromError(error: unknown): string {
  if (!error) return 'Terjadi kesalahan. Coba lagi.'
  const raw = error instanceof Error ? error.message : String(error)
  const msg = raw || 'Terjadi kesalahan. Coba lagi.'

  const quote = quoteChangedTotal(error)
  if (quote !== null) return `Total berubah menjadi Rp ${quote.toLocaleString('id-ID')}. Konfirmasi ulang.`

  for (const [code, text] of Object.entries(ERROR_MESSAGES)) {
    if (msg.includes(code)) return text
  }
  if (msg.includes('one_active_ticket_per_spot')) return ERROR_MESSAGES.SPOT_OCCUPIED
  if (msg.includes('one_income_per_ticket')) return ERROR_MESSAGES.TICKET_ALREADY_COMPLETED
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('Failed to fetch')) {
    return ERROR_MESSAGES.OFFLINE
  }
  return msg
}

export function quoteChangedTotal(error: unknown): number | null {
  const raw = error instanceof Error ? error.message : String(error ?? '')
  const match = raw.match(/QUOTE_CHANGED:(\d+)/)
  if (!match) return null
  const n = Number.parseInt(match[1], 10)
  return Number.isFinite(n) ? n : null
}
