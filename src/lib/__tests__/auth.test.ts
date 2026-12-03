import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {},
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
    rpc: async () => ({ data: null, error: null }),
  },
}))

import { isValidUsername, normalizeUsername, usernameToEmail } from '@/services/authService'

describe('authService username', () => {
  it('normalizeUsername trim + lowercase', () => {
    expect(normalizeUsername('  Admin1  ')).toBe('admin1')
    expect(normalizeUsername('KASIR_01')).toBe('kasir_01')
  })

  it('usernameToEmail memetakan ke email internal tirta.local', () => {
    expect(usernameToEmail('Admin1')).toBe('admin1@tirta.local')
    expect(usernameToEmail(' kasir.01 ')).toBe('kasir.01@tirta.local')
  })

  it('isValidUsername menerima format yang diizinkan', () => {
    expect(isValidUsername('admin1')).toBe(true)
    expect(isValidUsername('kasir_01')).toBe(true)
    expect(isValidUsername('a.b-c')).toBe(true)
    expect(isValidUsername('abc')).toBe(true)
  })

  it('isValidUsername menolak format tidak valid', () => {
    expect(isValidUsername('ab')).toBe(false) // terlalu pendek
    expect(isValidUsername('a'.repeat(25))).toBe(false) // terlalu panjang
    expect(isValidUsername('user name')).toBe(false)
    expect(isValidUsername('user@name')).toBe(false)
    expect(isValidUsername('user!')).toBe(false)
    expect(isValidUsername('')).toBe(false)
  })

  it('isValidUsername menerima huruf besar karena dinormalisasi', () => {
    expect(isValidUsername('Admin1')).toBe(true)
  })
})
