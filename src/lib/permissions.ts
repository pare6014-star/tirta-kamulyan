import type { Role } from '@/types'

export function isAdmin(role: Role | null | undefined): boolean {
  return role === 'admin'
}

export function canVoid(role: Role | null | undefined): boolean {
  return isAdmin(role)
}

export function canEditTransaction(role: Role | null | undefined): boolean {
  return isAdmin(role)
}

export function canManageCategories(role: Role | null | undefined): boolean {
  return isAdmin(role)
}

export function canManageSettings(role: Role | null | undefined): boolean {
  return isAdmin(role)
}

export function canManageSpot(role: Role | null | undefined): boolean {
  return isAdmin(role)
}

export function canManageUsers(role: Role | null | undefined): boolean {
  return isAdmin(role)
}

export function canSellTicket(role: Role | null | undefined): boolean {
  return role === 'admin' || role === 'staff'
}

export function canAddTransaction(role: Role | null | undefined): boolean {
  return role === 'admin' || role === 'staff'
}
