import type { Category, Spot } from '@/types'

export const DEFAULT_BUSINESS_NAME = 'Tirta Kamulyan'
export const DEFAULT_HOURLY_RATE = 25_000
export const DEFAULT_TIMEZONE = 'Asia/Jakarta'

export const DEFAULT_CATEGORIES: Array<Pick<Category, 'code' | 'name' | 'type' | 'is_system'>> = [
  { code: 'ticket_income', name: 'Tiket Pemancingan', type: 'in', is_system: true },
  { code: 'fish_sale', name: 'Jual Ikan', type: 'in', is_system: false },
  { code: 'warung_sale', name: 'Warung', type: 'in', is_system: false },
  { code: 'other_income', name: 'Lainnya', type: 'in', is_system: false },
  { code: 'fish_purchase', name: 'Beli Ikan', type: 'out', is_system: false },
  { code: 'warung_purchase', name: 'Belanja Warung', type: 'out', is_system: false },
  { code: 'operational', name: 'Operasional', type: 'out', is_system: false },
  { code: 'salary', name: 'Gaji', type: 'out', is_system: false },
  { code: 'utilities', name: 'Listrik & Air', type: 'out', is_system: false },
  { code: 'other_expense', name: 'Lainnya', type: 'out', is_system: false },
]

export const SPOT_COUNT = 100

export function makeSpots(workspaceId: string): Array<Pick<Spot, 'workspace_id' | 'number' | 'active'>> {
  return Array.from({ length: SPOT_COUNT }, (_, i) => ({
    workspace_id: workspaceId,
    number: i + 1,
    active: true,
  }))
}
