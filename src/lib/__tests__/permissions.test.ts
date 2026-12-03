import { describe, expect, it } from 'vitest'
import {
  canAddTransaction,
  canEditTransaction,
  canManageCategories,
  canManageSettings,
  canManageSpot,
  canManageUsers,
  canSellTicket,
  canVoid,
  isAdmin,
} from '@/lib/permissions'

describe('permissions', () => {
  it('admin memiliki semua izin admin', () => {
    expect(isAdmin('admin')).toBe(true)
    expect(canVoid('admin')).toBe(true)
    expect(canEditTransaction('admin')).toBe(true)
    expect(canManageCategories('admin')).toBe(true)
    expect(canManageSettings('admin')).toBe(true)
    expect(canManageSpot('admin')).toBe(true)
    expect(canManageUsers('admin')).toBe(true)
    expect(canSellTicket('admin')).toBe(true)
    expect(canAddTransaction('admin')).toBe(true)
  })

  it('staff hanya bisa aksi operasional, bukan admin', () => {
    expect(isAdmin('staff')).toBe(false)
    expect(canVoid('staff')).toBe(false)
    expect(canEditTransaction('staff')).toBe(false)
    expect(canManageCategories('staff')).toBe(false)
    expect(canManageSettings('staff')).toBe(false)
    expect(canManageSpot('staff')).toBe(false)
    expect(canManageUsers('staff')).toBe(false)
    expect(canSellTicket('staff')).toBe(true)
    expect(canAddTransaction('staff')).toBe(true)
  })

  it('role kosong/null tidak punya izin', () => {
    expect(isAdmin(null)).toBe(false)
    expect(isAdmin(undefined)).toBe(false)
    expect(canSellTicket(null)).toBe(false)
    expect(canAddTransaction(undefined)).toBe(false)
    expect(canVoid(null)).toBe(false)
  })
})
