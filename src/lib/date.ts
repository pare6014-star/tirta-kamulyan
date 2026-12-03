export const BUSINESS_TZ = 'Asia/Jakarta'

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

// Asia/Jakarta tidak pernah DST; offset UTC+7 tetap.
export function toJakarta(date: Date): Date {
  return new Date(date.getTime() + JAKARTA_OFFSET_MS)
}

export function fromJakarta(local: Date): Date {
  return new Date(local.getTime() - JAKARTA_OFFSET_MS)
}

export function toISODate(date: Date): string {
  const j = toJakarta(date)
  return `${j.getUTCFullYear()}-${pad(j.getUTCMonth() + 1)}-${pad(j.getUTCDate())}`
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now)
}

export function startOfDayISO(dateISO: string): string {
  return `${dateISO}T00:00:00+07:00`
}

export function endOfDayISO(dateISO: string): string {
  return `${dateISO}T23:59:59.999+07:00`
}

export function monthRange(dateISO: string = todayISO()): { from: string; to: string } {
  const [y, m] = dateISO.split('-').map(Number)
  const year = y
  const month = m
  const from = `${year}-${pad(month)}-01`
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const to = `${year}-${pad(month)}-${pad(lastDay)}`
  return { from, to }
}

export function currentMonthRange(now: Date = new Date()): { from: string; to: string } {
  return monthRange(todayISO(now))
}

export function lastNDays(n: number, endISO: string = todayISO()): { from: string; to: string } {
  const [y, m, d] = endISO.split('-').map(Number)
  const end = Date.UTC(y, m - 1, d)
  const start = end - (n - 1) * 86_400_000
  const s = new Date(start)
  const from = `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}`
  return { from, to: endISO }
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function formatDateLong(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d, 12))
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: BUSINESS_TZ,
  }).format(date)
}

export function formatDateShort(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d, 12))
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: BUSINESS_TZ,
  }).format(date)
}

export function formatTime(iso: string): string {
  const date = new Date(iso)
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: BUSINESS_TZ,
  }).format(date)
}

export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.trunc(minutes))
  const h = Math.floor(total / 60)
  const m = total % 60
  if (h === 0) return `${m} menit`
  if (m === 0) return `${h} jam`
  return `${h} jam ${m} menit`
}

export function formatDurationSeconds(seconds: number): string {
  return formatDuration(Math.floor(Math.max(0, seconds) / 60))
}

export function daysAgoLabel(dateISO: string, now: Date = new Date()): string {
  const today = todayISO(now)
  const [ty, tm, td] = today.split('-').map(Number)
  const [y, m, d] = dateISO.split('-').map(Number)
  const todayMs = Date.UTC(ty, tm - 1, td)
  const dateMs = Date.UTC(y, m - 1, d)
  const diff = Math.round((todayMs - dateMs) / 86_400_000)
  if (diff === 0) return 'Hari ini'
  if (diff === 1) return 'Kemarin'
  if (diff === -1) return 'Besok'
  return formatDateShort(dateISO)
}

export function shortDayName(dateISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d, 12))
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short', timeZone: BUSINESS_TZ }).format(date)
}

export function greeting(now: Date = new Date()): string {
  const hour = toJakarta(now).getUTCHours()
  if (hour < 11) return 'Selamat pagi'
  if (hour < 15) return 'Selamat siang'
  if (hour < 18) return 'Selamat sore'
  return 'Selamat malam'
}
