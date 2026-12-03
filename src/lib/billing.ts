export interface BillingBreakdown {
  durationSeconds: number
  durationMinutes: number
  billableHours: number
  total: number
}

// durasi_detik = now - entered_at
// jam_ditagih = max(1, ceil(durasi_detik / 3600))
// total = rate_per_hour * jam_ditagih
export function calculateBill(
  ratePerHour: number,
  enteredAtISO: string,
  nowMs: number = Date.now(),
): BillingBreakdown {
  const enteredMs = Date.parse(enteredAtISO)
  const start = Number.isFinite(enteredMs) ? enteredMs : nowMs
  const durationSeconds = Math.max(0, Math.floor((nowMs - start) / 1000))
  const durationMinutes = Math.floor(durationSeconds / 60)
  const billableHours = Math.max(1, Math.ceil(durationSeconds / 3600))
  const rate = Number.isFinite(ratePerHour) && ratePerHour > 0 ? Math.trunc(ratePerHour) : 0
  return { durationSeconds, durationMinutes, billableHours, total: billableHours * rate }
}
