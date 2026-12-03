import { useAuth } from '@/context/AuthProvider'
import type { Settings, Workspace } from '@/types'

export function useWorkspace(): Workspace | null {
  return useAuth().user?.workspace ?? null
}

export function useWorkspaceId(): string | null {
  return useAuth().user?.workspace.id ?? null
}

export function useCurrentSettings(): Settings | null {
  return useAuth().user?.settings ?? null
}
