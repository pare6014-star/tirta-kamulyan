import type { QueryClient } from '@tanstack/react-query'

/**
 * Satu sumber kebenaran untuk query key.
 * Realtime dan mutasi menginvalidasi grup di bawah, bukan menulis cache manual.
 */
export const queryKeys = {
  me: () => ['me'] as const,
  workspace: () => ['workspace'] as const,
  settings: () => ['settings'] as const,
  categories: () => ['categories'] as const,
  spots: () => ['spots'] as const,
  places: () => ['spots', 'places'] as const,
  tickets: () => ['tickets'] as const,
  activeTickets: () => ['tickets', 'active'] as const,
  ticket: (ticketId: string) => ['tickets', 'detail', ticketId] as const,
  ticketHistory: (filters?: unknown) => ['tickets', 'history', filters ?? null] as const,
  transactions: (filters?: unknown) => ['transactions', filters ?? null] as const,
  transaction: (transactionId: string) => ['transactions', 'detail', transactionId] as const,
  transactionAudit: (transactionId: string) => ['transactions', 'audit', transactionId] as const,
  balance: () => ['balance'] as const,
  report: () => ['report'] as const,
  reportSummary: (range: unknown) => ['report', 'summary', range] as const,
  reportDaily: (range: unknown) => ['report', 'daily', range] as const,
  reportMonthly: (year: number) => ['report', 'monthly', year] as const,
  reportCategory: (range: unknown) => ['report', 'category', range] as const,
  reportTicket: (range: unknown) => ['report', 'ticket', range] as const,
  reportTicketRows: (range: unknown) => ['report', 'ticketRows', range] as const,
  users: () => ['users'] as const,
}

/** Alias supaya pemanggilan bisa memakai `keys` atau `qk` sesuai selera modul. */
export const keys = queryKeys
export const qk = queryKeys

/** Data tempat/tiket berubah: peta, riwayat tiket, transaksi turunan, dan laporan. */
export async function invalidateTicketData(client: QueryClient): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: ['spots'] }),
    client.invalidateQueries({ queryKey: ['tickets'] }),
    client.invalidateQueries({ queryKey: ['transactions'] }),
    client.invalidateQueries({ queryKey: ['report'] }),
    client.invalidateQueries({ queryKey: ['balance'] }),
  ])
}

/** Transaksi manual berubah: daftar, audit, saldo, dan laporan. */
export async function invalidateTransactionData(client: QueryClient): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: ['transactions'] }),
    client.invalidateQueries({ queryKey: ['report'] }),
    client.invalidateQueries({ queryKey: ['balance'] }),
  ])
}

/** Data kategori/pengaturan berubah. */
export async function invalidateSettingsData(client: QueryClient): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: keys.settings() }),
    client.invalidateQueries({ queryKey: keys.categories() }),
    client.invalidateQueries({ queryKey: ['me'] }),
    client.invalidateQueries({ queryKey: ['workspace'] }),
  ])
}

/** Data pengguna/role berubah. */
export async function invalidateUsersData(client: QueryClient): Promise<void> {
  await Promise.all([
    client.invalidateQueries({ queryKey: keys.users() }),
    client.invalidateQueries({ queryKey: ['me'] }),
    client.invalidateQueries({ queryKey: ['workspace'] }),
  ])
}
